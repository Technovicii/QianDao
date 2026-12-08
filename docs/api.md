# API conventions

Status: planned. No endpoint is currently implemented. The authoritative route
inventory, authorization matrix and response contract are in
[Issue #1](https://github.com/Technovicii/QianDao/issues/1), sections 5 and 12.

Use `/api/v1`, REST, and shared TypeScript/Zod request and response contracts.
Ordinary successful JSON responses have data and a null error; failed responses
have null data and an error containing a stable code and message. Binary image
and workbook responses are documented exceptions.

Validate external inputs at the boundary. Resolve identity and roles server-side;
enforce authorization and resource ownership for every sensitive operation.
State-changing requests must not use GET; protect cookie-authenticated mutations
against CSRF. Do not cache sensitive token or photograph responses.

For each implemented endpoint, document method, path, request schema, response
DTO, authorization, validation, status codes, stable error codes and relevant
state effects. Update the shared contract and integration tests together.
Client logic must not parse human-readable errors to make business decisions.
Do not expose stack traces, credentials or private records.
