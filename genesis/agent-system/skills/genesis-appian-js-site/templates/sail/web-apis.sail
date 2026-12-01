/* ============================================================================================================
   Web API expressions. One block per Web API: create each with createWebApi(name, urlAlias, httpMethod, appUuid,
   description, expressionFilePath) — write the block to a file first and pass its path. A Web API body stays a
   thin adapter: read the request, call ONE rule, answer through rule!PREFIX_jsonResponse. All logic lives in
   expression rules, which you can test with testRule; a Web API cannot be unit-tested that way.
   ============================================================================================================ */


/* ---- GET PREFIX_session  (name "PREFIX Session", urlAlias "PREFIX_session" in lower case) ------------------- */
rule!PREFIX_apiSession()


/* ---- GET PREFIX_items  ("PREFIX Items") -----------------------------------------------------------------------
   Query parameters arrive in http!request.queryParameters as text. Read each with index(..., default "") and
   pass it on as Text; the rule parses, clamps and whitelists. The query-string names here ARE the JS contract:
   keep them identical to the keys the JS puts in api(alias, {params: {...}}). */
a!localVariables(
  local!qp: index(http!request, "queryParameters", a!map()),
  rule!PREFIX_apiItems(
    q: tostring(index(local!qp, "q", "")),
    statusId: tostring(index(local!qp, "statusId", "")),
    sortField: tostring(index(local!qp, "sort", "")),
    sortDir: tostring(index(local!qp, "dir", "")),
    startIndex: tostring(index(local!qp, "startIndex", "")),
    batchSize: tostring(index(local!qp, "batchSize", ""))
  )
)


/* ---- GET PREFIX_item  ("PREFIX Item") -------------------------------------------------------------------------- */
a!localVariables(
  local!qp: index(http!request, "queryParameters", a!map()),
  rule!PREFIX_apiItem(id: tostring(index(local!qp, "id", "")))
)


/* ---- POST PREFIX_item_save  ("PREFIX Item Save") — write through a process model ---------------------------------
   Use a process model when the write must record record events (an audit trail), touches several record types,
   or needs follow-up steps. The JSON body arrives as text in http!request.body: parse it with a!fromJson. The
   prepare rule decides; this body only writes when it says 200. isSynchronous: true makes the click wait for
   the process, so the answer can say "saved" (onSuccess) or "failed" (onError); onIncomplete (202) covers a
   process that has not finished in time. The process model needs process parameters named as below, and every
   user who may POST needs Initiator on it. Return the saved id when the process can output it, so the JS can
   open the record (otherwise the JS returns to the list). */
a!localVariables(
  local!rawBody: tostring(index(http!request, "body", "")),
  local!payload: if(a!isNullOrEmpty(local!rawBody), a!map(), a!fromJson(local!rawBody)),
  local!prep: rule!PREFIX_prepareItemSave(payload: local!payload),
  if(
    local!prep.status <> 200,
    rule!PREFIX_jsonResponse(
      statusCode: local!prep.status,
      body: a!map(ok: false, message: local!prep.message, errors: a!defaultValue(local!prep.errors, {}))
    ),
    a!startProcess(
      processModel: cons!PREFIX_PM_SAVE_ITEM,
      processParameters: a!map(item: local!prep.record, isUpdate: local!prep.isUpdate),
      isSynchronous: true,
      onSuccess: rule!PREFIX_jsonResponse(statusCode: 200, body: a!map(ok: true, message: local!prep.message, isUpdate: local!prep.isUpdate)),
      onError: rule!PREFIX_jsonResponse(statusCode: 500, body: a!map(ok: false, message: "The item could not be saved. Please try again.")),
      onIncomplete: rule!PREFIX_jsonResponse(statusCode: 202, body: a!map(ok: true, message: local!prep.message & " It may take a moment to appear.", isUpdate: local!prep.isUpdate))
    )
  )
)


/* ---- POST PREFIX_item_save — alternative: write the record directly ------------------------------------------
   NOT in the reference sample (which writes through process models): createWebApi validates the expression on
   save, so fix whatever it refuses, and say in your report that this variant was not proven on a live site.
   For a simple single-record write that needs no record events. a!writeRecords writes NO record events (use the
   process version above when the audit history matters). One smart service per call: never chain a second
   a!writeRecords / a!startProcess / a!deleteRecords in the same body. */
a!localVariables(
  local!rawBody: tostring(index(http!request, "body", "")),
  local!payload: if(a!isNullOrEmpty(local!rawBody), a!map(), a!fromJson(local!rawBody)),
  local!prep: rule!PREFIX_prepareItemSave(payload: local!payload),
  if(
    local!prep.status <> 200,
    rule!PREFIX_jsonResponse(
      statusCode: local!prep.status,
      body: a!map(ok: false, message: local!prep.message, errors: a!defaultValue(local!prep.errors, {}))
    ),
    a!writeRecords(
      records: local!prep.record,
      onSuccess: rule!PREFIX_jsonResponse(
        statusCode: 200,
        body: a!map(
          ok: true,
          message: local!prep.message,
          isUpdate: local!prep.isUpdate,
          id: a!localVariables(
            local!saved: index(fv!recordsUpdated, 1, null),
            if(a!isNullOrEmpty(local!saved), null, local!saved['recordType!{RT_UUID}PREFIX Item.fields.{F_ID_UUID}id'])
          )
        )
      ),
      onError: rule!PREFIX_jsonResponse(statusCode: 500, body: a!map(ok: false, message: "The item could not be saved. Please try again."))
    )
  )
)
