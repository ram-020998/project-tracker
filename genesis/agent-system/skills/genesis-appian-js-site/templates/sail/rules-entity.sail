/* ============================================================================================================
   Per-entity expression rules behind the web APIs, shown for an "Item" record type. Make one set per entity
   the site reads or writes. Create each with createExpressionRule (name = block title, inputs as listed).
   'recordType!{RT_UUID}PREFIX Item.fields.{F_x_UUID}x' stands for the real UUID-qualified reference: take
   every UUID from getRecordType, never invent one. Relationship paths add .relationships.{REL_UUID}name.
   ============================================================================================================ */


/* ---- PREFIX_getItemQueryFields ------------------------------------------------------------------------------
   Inputs: none
   The one field list every Item query uses (a!queryRecordType returns only the primary key unless fields are
   listed). Include the related fields the JSON needs, such as the status label. */
{
  'recordType!{RT_UUID}PREFIX Item.fields.{F_ID_UUID}id',
  'recordType!{RT_UUID}PREFIX Item.fields.{F_NAME_UUID}name',
  'recordType!{RT_UUID}PREFIX Item.fields.{F_DESCRIPTION_UUID}description',
  'recordType!{RT_UUID}PREFIX Item.fields.{F_STATUSID_UUID}statusId',
  'recordType!{RT_UUID}PREFIX Item.fields.{F_DUEDATE_UUID}dueDate',
  'recordType!{RT_UUID}PREFIX Item.fields.{F_OWNER_UUID}owner',
  'recordType!{RT_UUID}PREFIX Item.fields.{F_UPDATEDAT_UUID}updatedAt',
  'recordType!{RT_UUID}PREFIX Item.fields.{F_UPDATEDBY_UUID}updatedBy',
  'recordType!{RT_UUID}PREFIX Item.relationships.{REL_STATUS_UUID}status.fields.{STATUS_LABEL_UUID}label'
}


/* ---- PREFIX_itemToMap ---------------------------------------------------------------------------------------
   Inputs: item (the PREFIX Item record type), roles (Map)
   Flattens one record into the JSON object the JS reads. Rules for every *ToMap rule:
   - camelCase keys, the same names in every endpoint that returns this entity;
   - ids as numbers; text as "" when null (a!defaultValue); dates via PREFIX_formatDate ("YYYY-MM-DD");
     date-times via PREFIX_formatDateTime (ISO UTC); users as username + a ...Name display field;
   - the labels of related lookups (statusName), so the JS never looks an id up;
   - permission flags (canEdit, canDelete, can<Action>) computed HERE from the record and the roles: the JS shows
     a button only when its flag is true, and the matching prepare rule checks the same thing again. */
a!localVariables(
  local!i: ri!item,
  local!roles: if(a!isNullOrEmpty(ri!roles), rule!PREFIX_getCurrentUserRoles(), ri!roles),
  local!owner: local!i['recordType!{RT_UUID}PREFIX Item.fields.{F_OWNER_UUID}owner'],
  local!isOwner: tostring(local!owner) = tostring(loggedInUser()),
  a!map(
    id: local!i['recordType!{RT_UUID}PREFIX Item.fields.{F_ID_UUID}id'],
    name: a!defaultValue(local!i['recordType!{RT_UUID}PREFIX Item.fields.{F_NAME_UUID}name'], ""),
    description: a!defaultValue(local!i['recordType!{RT_UUID}PREFIX Item.fields.{F_DESCRIPTION_UUID}description'], ""),
    statusId: local!i['recordType!{RT_UUID}PREFIX Item.fields.{F_STATUSID_UUID}statusId'],
    statusName: a!defaultValue(local!i['recordType!{RT_UUID}PREFIX Item.relationships.{REL_STATUS_UUID}status.fields.{STATUS_LABEL_UUID}label'], ""),
    dueDate: rule!PREFIX_formatDate(value: local!i['recordType!{RT_UUID}PREFIX Item.fields.{F_DUEDATE_UUID}dueDate']),
    ownerUsername: tostring(local!owner),
    ownerName: rule!PREFIX_userDisplayName(user: local!owner),
    updatedAt: rule!PREFIX_formatDateTime(value: local!i['recordType!{RT_UUID}PREFIX Item.fields.{F_UPDATEDAT_UUID}updatedAt']),
    updatedByName: rule!PREFIX_userDisplayName(user: local!i['recordType!{RT_UUID}PREFIX Item.fields.{F_UPDATEDBY_UUID}updatedBy']),
    canEdit: or(local!roles.isAdmin, and(local!isOwner, local!roles.isUser))
  )
)


/* ---- PREFIX_getItemById -------------------------------------------------------------------------------------
   Inputs: id (Number (Integer))
   One record or null. Record-level security still applies: a user who may not see it gets null (-> 404). */
if(
  a!isNullOrEmpty(ri!id),
  null,
  index(
    a!queryRecordType(
      recordType: 'recordType!{RT_UUID}PREFIX Item',
      fields: rule!PREFIX_getItemQueryFields(),
      filters: a!queryFilter(field: 'recordType!{RT_UUID}PREFIX Item.fields.{F_ID_UUID}id', operator: "=", value: ri!id),
      pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 1)
    ).data,
    1,
    null
  )
)


/* ---- PREFIX_apiItems ----------------------------------------------------------------------------------------
   Inputs (ALL Text, straight from the query string): q, statusId, sortField, sortDir, startIndex, batchSize
   testInputs: give each "\"\"" (empty text) and test once more with real values.
   Body of GET PREFIX_items. Authorize first, then parse and clamp every input, then query.
   - sortField is looked up in a WHITELIST map (JS name -> field); anything else falls back to the default.
   - batchSize is clamped (here 1..500, default 25); startIndex >= 1; fetchTotalCount: true for the pager.
   - each filter has applyWhen, so an empty parameter adds no filter.
   - a second sort on the primary key keeps paging stable when the first sort ties. */
a!localVariables(
  local!roles: rule!PREFIX_getCurrentUserRoles(),
  if(
    not(or(local!roles.isUser, local!roles.isAdmin)),
    rule!PREFIX_jsonResponse(statusCode: 403, body: a!map(ok: false, message: "You don't have access to items.")),
    a!localVariables(
      local!q: trim(a!defaultValue(ri!q, "")),
      local!statusId: tointeger(ri!statusId),
      local!sortFields: a!map(
        name: 'recordType!{RT_UUID}PREFIX Item.fields.{F_NAME_UUID}name',
        dueDate: 'recordType!{RT_UUID}PREFIX Item.fields.{F_DUEDATE_UUID}dueDate',
        updatedAt: 'recordType!{RT_UUID}PREFIX Item.fields.{F_UPDATEDAT_UUID}updatedAt',
        status: 'recordType!{RT_UUID}PREFIX Item.relationships.{REL_STATUS_UUID}status.fields.{STATUS_LABEL_UUID}label'
      ),
      local!sortKey: if(contains(a!keys(local!sortFields), a!defaultValue(ri!sortField, "")), ri!sortField, "updatedAt"),
      local!ascending: lower(a!defaultValue(ri!sortDir, "")) = "asc",
      local!startIndex: max(1, a!defaultValue(tointeger(ri!startIndex), 1)),
      local!batchSize: min(500, max(1, a!defaultValue(tointeger(ri!batchSize), 25))),
      local!query: a!queryRecordType(
        recordType: 'recordType!{RT_UUID}PREFIX Item',
        fields: rule!PREFIX_getItemQueryFields(),
        filters: {
          a!queryFilter(field: 'recordType!{RT_UUID}PREFIX Item.fields.{F_NAME_UUID}name', operator: "includes", value: local!q, applyWhen: a!isNotNullOrEmpty(local!q)),
          a!queryFilter(field: 'recordType!{RT_UUID}PREFIX Item.fields.{F_STATUSID_UUID}statusId', operator: "=", value: local!statusId, applyWhen: a!isNotNullOrEmpty(local!statusId))
        },
        pagingInfo: a!pagingInfo(
          startIndex: local!startIndex,
          batchSize: local!batchSize,
          sort: {
            a!sortInfo(field: index(local!sortFields, local!sortKey, null), ascending: local!ascending),
            a!sortInfo(field: 'recordType!{RT_UUID}PREFIX Item.fields.{F_ID_UUID}id', ascending: local!ascending)
          }
        ),
        fetchTotalCount: true
      ),
      rule!PREFIX_jsonResponse(
        statusCode: 200,
        body: a!map(
          ok: true,
          items: a!forEach(items: a!defaultValue(local!query.data, {}), expression: rule!PREFIX_itemToMap(item: fv!item, roles: local!roles)),
          totalCount: a!defaultValue(local!query.totalCount, 0),
          startIndex: local!startIndex,
          batchSize: local!batchSize
        )
      )
    )
  )
)


/* ---- PREFIX_apiItem -----------------------------------------------------------------------------------------
   Inputs: id (Text)
   Body of GET PREFIX_item?id=N. 400 for a bad id, 404 when missing or not visible, else {ok, item}. */
a!localVariables(
  local!roles: rule!PREFIX_getCurrentUserRoles(),
  local!id: tointeger(ri!id),
  local!item: if(a!isNullOrEmpty(local!id), null, rule!PREFIX_getItemById(id: local!id)),
  if(
    not(or(local!roles.isUser, local!roles.isAdmin)),
    rule!PREFIX_jsonResponse(statusCode: 403, body: a!map(ok: false, message: "You don't have access to items.")),
    if(
      a!isNullOrEmpty(local!id),
      rule!PREFIX_jsonResponse(statusCode: 400, body: a!map(ok: false, message: "An item id is required.")),
      if(
        a!isNullOrEmpty(local!item),
        rule!PREFIX_jsonResponse(statusCode: 404, body: a!map(ok: false, message: "That item could not be found.")),
        rule!PREFIX_jsonResponse(statusCode: 200, body: a!map(ok: true, item: rule!PREFIX_itemToMap(item: local!item, roles: local!roles)))
      )
    )
  )
)


/* ---- PREFIX_validateItem ------------------------------------------------------------------------------------
   Inputs: payload (Map)
   Server-side validation of the JSON body. Returns errors (a list of {field, message}, empty when valid;
   field = the JSON key, so the JS can put the message under that input) and the normalized values to write.
   The JS validate() mirrors these checks for speed, but this rule is the one that counts. Check every id
   against its lookup list (a forged id must fail), every length, every date, every range. */
a!localVariables(
  local!p: a!defaultValue(ri!payload, a!map()),
  local!name: trim(tostring(a!defaultValue(index(local!p, "name", null), ""))),
  local!description: trim(tostring(a!defaultValue(index(local!p, "description", null), ""))),
  local!statusId: tointeger(index(local!p, "statusId", null)),
  local!dueText: trim(tostring(a!defaultValue(index(local!p, "dueDate", null), ""))),
  local!dueDate: rule!PREFIX_parseIsoDate(value: local!dueText),
  local!statusIds: tointeger(a!forEach(items: rule!PREFIX_getLookups().statuses, expression: fv!item.id)),
  local!checks: {
    a!map(field: "name", message: "Name is required.", failed: a!isNullOrEmpty(local!name)),
    a!map(field: "name", message: "Name must be 255 characters or fewer.", failed: len(local!name) > 255),
    a!map(field: "statusId", message: "Status is required.", failed: a!isNullOrEmpty(local!statusId)),
    a!map(field: "statusId", message: "Select a valid status.", failed: and(a!isNotNullOrEmpty(local!statusId), not(contains(local!statusIds, local!statusId)))),
    a!map(field: "dueDate", message: "Due date must be a valid date in YYYY-MM-DD format.", failed: and(a!isNotNullOrEmpty(local!dueText), a!isNullOrEmpty(local!dueDate))),
    a!map(field: "description", message: "Description must be 4000 characters or fewer.", failed: len(local!description) > 4000)
  },
  a!map(
    errors: a!forEach(
      items: local!checks,
      expression: if(fv!item.failed, a!map(field: fv!item.field, message: fv!item.message), null)
    ),
    values: a!map(name: local!name, description: local!description, statusId: local!statusId, dueDate: local!dueDate)
  )
)
/* Note: a!forEach returns a null for each passing check; the prepare rule removes them with reject(fn!isnull, ...). */


/* ---- PREFIX_prepareItemSave ---------------------------------------------------------------------------------
   Inputs: payload (Map)
   Authorize + validate + build the record to write, WITHOUT writing. Returns a map:
     status 403 | 404 | 422 | 200, message, errors (422), record, isUpdate.
   The web API then writes only when status = 200. Order: who may do this -> does the target exist -> may this
   user change it -> is the data valid. Server-owned fields (owner, created/updated by and at, status after an
   edit) come from here, never from the payload. */
a!localVariables(
  local!roles: rule!PREFIX_getCurrentUserRoles(),
  local!id: tointeger(index(a!defaultValue(ri!payload, a!map()), "id", null)),
  local!isUpdate: a!isNotNullOrEmpty(local!id),
  local!existing: if(local!isUpdate, rule!PREFIX_getItemById(id: local!id), null),
  local!canEdit: if(
    a!isNullOrEmpty(local!existing),
    false,
    rule!PREFIX_itemToMap(item: local!existing, roles: local!roles).canEdit
  ),
  local!validation: rule!PREFIX_validateItem(payload: ri!payload),
  local!errors: reject(fn!isnull, local!validation.errors),
  local!v: local!validation.values,
  if(
    not(or(local!roles.isUser, local!roles.isAdmin)),
    a!map(status: 403, message: "You don't have permission to save items."),
    if(
      and(local!isUpdate, a!isNullOrEmpty(local!existing)),
      a!map(status: 404, message: "That item could not be found."),
      if(
        and(local!isUpdate, not(local!canEdit)),
        a!map(status: 403, message: "You can only change items you own."),
        if(
          a!isNotNullOrEmpty(local!errors),
          a!map(status: 422, message: "Please correct the highlighted fields.", errors: local!errors),
          a!map(
            status: 200,
            isUpdate: local!isUpdate,
            message: if(local!isUpdate, "Item updated.", "Item created."),
            record: 'recordType!{RT_UUID}PREFIX Item'(
              'recordType!{RT_UUID}PREFIX Item.fields.{F_ID_UUID}id': if(local!isUpdate, local!id, null),
              'recordType!{RT_UUID}PREFIX Item.fields.{F_NAME_UUID}name': local!v.name,
              'recordType!{RT_UUID}PREFIX Item.fields.{F_DESCRIPTION_UUID}description': local!v.description,
              'recordType!{RT_UUID}PREFIX Item.fields.{F_STATUSID_UUID}statusId': local!v.statusId,
              'recordType!{RT_UUID}PREFIX Item.fields.{F_DUEDATE_UUID}dueDate': local!v.dueDate,
              'recordType!{RT_UUID}PREFIX Item.fields.{F_OWNER_UUID}owner': if(local!isUpdate, local!existing['recordType!{RT_UUID}PREFIX Item.fields.{F_OWNER_UUID}owner'], loggedInUser()),
              'recordType!{RT_UUID}PREFIX Item.fields.{F_UPDATEDAT_UUID}updatedAt': now(),
              'recordType!{RT_UUID}PREFIX Item.fields.{F_UPDATEDBY_UUID}updatedBy': loggedInUser()
            )
          )
        )
      )
    )
  )
)
