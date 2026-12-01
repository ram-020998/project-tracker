/* ============================================================================================================
   Shared expression rules every JS-site application needs. One rule per block below: create each with
   createExpressionRule (name = the block's title, inputs as listed, testInputs as listed), in this order.
   Replace PREFIX with the application prefix and cons!PREFIX_* with the application's constants.
   ============================================================================================================ */


/* ---- PREFIX_jsonResponse ------------------------------------------------------------------------------------
   Inputs:  statusCode (Number (Integer)), body (Map)
   testInputs: statusCode "200", body "a!map(ok: true)"
   The ONLY way a PREFIX web API answers. JSON, never cached, no MIME sniffing. */
a!httpResponse(
  statusCode: a!defaultValue(ri!statusCode, 200),
  headers: {
    a!httpHeader(name: "Content-Type", value: "application/json; charset=utf-8"),
    a!httpHeader(name: "Cache-Control", value: "no-store"),
    a!httpHeader(name: "X-Content-Type-Options", value: "nosniff")
  },
  body: a!toJson(value: a!defaultValue(ri!body, a!map()))
)


/* ---- PREFIX_getCurrentUserRoles -----------------------------------------------------------------------------
   Inputs: none
   Persona flags for the logged-in user, one Boolean per persona group. Pass a Group constant, never a group
   name (a name makes a!isUserMemberOfGroup false for everyone). Every PREFIX_api* / PREFIX_prepare* rule
   authorizes from this map; the JS only uses it to show or hide navigation. */
a!map(
  isUser: a!isUserMemberOfGroup(loggedInUser(), cons!PREFIX_USERS_GROUP),
  isAdmin: a!isUserMemberOfGroup(loggedInUser(), cons!PREFIX_ADMIN_GROUP)
)


/* ---- PREFIX_userDisplayName ---------------------------------------------------------------------------------
   Inputs: user (User)
   testInputs: user "loggedInUser()"
   "First Last", falling back to the username; "" when null. */
if(
  a!isNullOrEmpty(ri!user),
  "",
  a!localVariables(
    local!name: trim(user(ri!user, "firstName") & " " & user(ri!user, "lastName")),
    if(a!isNullOrEmpty(local!name), tostring(ri!user), local!name)
  )
)


/* ---- PREFIX_formatDate --------------------------------------------------------------------------------------
   Inputs: value (Date)
   testInputs: value "today()"
   Dates leave Appian as "YYYY-MM-DD" text ("" when null). The JS formats them without new Date(). */
if(a!isNullOrEmpty(ri!value), "", text(todate(ri!value), "yyyy-MM-dd"))


/* ---- PREFIX_formatDateTime ----------------------------------------------------------------------------------
   Inputs: value (Date and Time)
   testInputs: value "now()"
   Date-times leave Appian as ISO-8601 UTC "YYYY-MM-DDTHH:MM:SSZ" ("" when null); the JS shows local time. */
if(
  a!isNullOrEmpty(ri!value),
  "",
  a!localVariables(
    local!utc: gmt(ri!value),
    year(local!utc) & "-" & text(month(local!utc), "00") & "-" & text(day(local!utc), "00")
      & "T" & text(hour(local!utc), "00") & ":" & text(minute(local!utc), "00") & ":" & text(second(local!utc), "00") & "Z"
  )
)


/* ---- PREFIX_parseIsoDate ------------------------------------------------------------------------------------
   Inputs: value (Text)
   testInputs: value "\"2026-02-28\""
   "YYYY-MM-DD" text -> Date; null when it is not a real calendar date. Never use datevalue()/todate() on
   input from the JS: they parse the locale format and turn an ISO string into a wrong date without an error. */
a!localVariables(
  local!text: trim(a!defaultValue(ri!value, "")),
  local!parts: if(len(local!text) = 10, split(local!text, "-"), {}),
  local!y: tostring(index(local!parts, 1, "")),
  local!m: tostring(index(local!parts, 2, "")),
  local!d: tostring(index(local!parts, 3, "")),
  local!wellFormed: and(
    length(local!parts) = 3,
    len(local!y) = 4,
    len(local!m) = 2,
    len(local!d) = 2,
    len(cleanwith(local!y & local!m & local!d, "0123456789")) = 8
  ),
  if(
    not(local!wellFormed),
    null,
    a!localVariables(
      local!yi: tointeger(local!y),
      local!mi: tointeger(local!m),
      local!di: tointeger(local!d),
      if(
        or(local!yi < 1900, local!yi > 2200, local!mi < 1, local!mi > 12, local!di < 1),
        null,
        if(local!di > day(eomonth(date(local!yi, local!mi, 1), 0)), null, date(local!yi, local!mi, local!di))
      )
    )
  )
)


/* ---- PREFIX_getLookups --------------------------------------------------------------------------------------
   Inputs: none
   Every value set the site needs for dropdowns and filters, as lists of {id, label}. Sent once, in the
   session response. One query per reference table (only active rows for choices; all rows if old records
   must still show their label). Record and field references are UUID-qualified (copy them from getRecordType). */
a!localVariables(
  local!statuses: a!queryRecordType(
    recordType: 'recordType!{STATUS_RT_UUID}PREFIX Item Status',
    fields: {
      'recordType!{STATUS_RT_UUID}PREFIX Item Status.fields.{STATUS_ID_UUID}id',
      'recordType!{STATUS_RT_UUID}PREFIX Item Status.fields.{STATUS_LABEL_UUID}label'
    },
    filters: a!queryFilter(
      field: 'recordType!{STATUS_RT_UUID}PREFIX Item Status.fields.{STATUS_ACTIVE_UUID}isActive',
      operator: "=",
      value: true
    ),
    pagingInfo: a!pagingInfo(
      startIndex: 1,
      batchSize: 500,
      sort: a!sortInfo(field: 'recordType!{STATUS_RT_UUID}PREFIX Item Status.fields.{STATUS_SORT_UUID}sortOrder', ascending: true)
    )
  ).data,
  a!map(
    statuses: a!forEach(
      items: local!statuses,
      expression: a!map(
        id: fv!item['recordType!{STATUS_RT_UUID}PREFIX Item Status.fields.{STATUS_ID_UUID}id'],
        label: fv!item['recordType!{STATUS_RT_UUID}PREFIX Item Status.fields.{STATUS_LABEL_UUID}label']
      )
    )
  )
)


/* ---- PREFIX_apiSession --------------------------------------------------------------------------------------
   Inputs: none
   Body of GET PREFIX_session: the first call the site makes. The site reads who the user is, which pages to
   show, every lookup list, today's server date and the regular Appian domain (for Sign out and other links
   out of the site, which may be served from another host). */
rule!PREFIX_jsonResponse(
  statusCode: 200,
  body: a!map(
    ok: true,
    user: a!map(
      username: tostring(loggedInUser()),
      name: rule!PREFIX_userDisplayName(user: loggedInUser()),
      email: a!defaultValue(user(loggedInUser(), "email"), "")
    ),
    roles: rule!PREFIX_getCurrentUserRoles(),
    lookups: rule!PREFIX_getLookups(),
    appianBaseUrl: cons!PREFIX_APPIAN_BASE_URL,
    today: rule!PREFIX_formatDate(value: today())
  )
)
