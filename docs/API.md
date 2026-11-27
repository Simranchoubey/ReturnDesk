# ReturnDesk — REST API Reference

All API endpoints follow REST conventions, accept and return `application/json`, and enforce all validation and business rules server-side.

## Response Envelopes

### Success Response
```json
{
  "success": true,
  "data": {}
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "INVALID_STATUS_TRANSITION",
    "message": "Cannot transition a request from OPEN to COMPLETED."
  }
}
```

Validation errors (`400`) may also include field-level details in `error.details`:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": {
      "customerEmail": ["Please provide a valid email address."]
    }
  }
}
```

## Standard Error Codes

| HTTP Status | Error Code | Meaning |
| --- | --- | --- |
| `400` | `INVALID_JSON` | Request body is not valid JSON. |
| `400` | `INVALID_ID` | Path parameter `id` is not a valid UUID. |
| `400` | `VALIDATION_ERROR` | Input fields or query parameters failed schema validation. |
| `400` | `INVALID_RESOLUTION` | Approval missing resolution or refund amount violates BR-02. |
| `404` | `REQUEST_NOT_FOUND` | Request ID does not exist or has been soft-removed. |
| `409` | `INVALID_STATUS_TRANSITION` | Transition violates BR-01 lifecycle rules. |
| `409` | `DUPLICATE_LIVE_REQUEST` | Active live request already exists for `(orderId, itemId)` (BR-03). |
| `409` | `REQUEST_LOCKED` | Request is `APPROVED`, `REJECTED`, or `COMPLETED` and cannot be edited (BR-04). |
| `409` | `CANNOT_REMOVE_REQUEST` | Request status is `IN_REVIEW`, `APPROVED`, or `COMPLETED` (BR-05). |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected failure (no stack trace exposed). |

---

## Endpoints

### 1. Health Check
- **Method & URL**: `GET /api/health`
- **Purpose**: Verifies application and PostgreSQL database connectivity.
- **Success Response (`200`)**:
  ```json
  {
    "success": true,
    "data": {
      "status": "ok",
      "database": "connected"
    }
  }
  ```

---

### 2. Dashboard Summary & Stats
- **Method & URL**: `GET /api/requests/stats`
- **Purpose**: Returns live status counts and the 5 most recently created active (`removedAt IS NULL`) return requests.
- **Success Response (`200`)**:
  ```json
  {
    "success": true,
    "data": {
      "counts": {
        "total": 32,
        "OPEN": 8,
        "IN_REVIEW": 7,
        "APPROVED": 6,
        "REJECTED": 5,
        "COMPLETED": 6
      },
      "recentRequests": [
        {
          "id": "uuid",
          "reference": "RD-00032",
          "customerName": "Maya Lin",
          "customerEmail": "maya@example.com",
          "orderId": "ORD-9042",
          "itemId": "SKU-104",
          "itemName": "Ceramic Pour-Over Kettle",
          "quantity": 1,
          "reason": "DAMAGED",
          "status": "OPEN",
          "resolution": null,
          "refundAmount": null,
          "createdAt": "2026-11-27T10:15:00.000Z",
          "updatedAt": "2026-11-27T10:15:00.000Z"
        }
      ]
    }
  }
  ```

---

### 3. Create Return Request
- **Method & URL**: `POST /api/requests`
- **Purpose**: Creates a new return request in `OPEN` status with a server-generated `reference`.
- **Request Body**:
  ```json
  {
    "customerName": "Aarav Mehta",
    "customerEmail": "aarav.mehta@example.com",
    "customerPhone": "+1-555-0142",
    "orderId": "ORD-1024",
    "itemId": "SKU-ERG-01",
    "itemName": "Ergonomic Footrest",
    "quantity": 1,
    "reason": "DAMAGED"
  }
  ```
- **Valid `reason` values**: `DAMAGED`, `WRONG_ITEM`, `SIZE_ISSUE`, `NOT_AS_DESCRIBED`, `CHANGED_MIND`.
- **Field constraints**:
  - `customerName`: 1 to 150 characters (trimmed).
  - `customerEmail`: valid RFC-compliant email address up to 255 characters.
  - `customerPhone`: 7 to 40 characters matching phone format (digits, optional leading `+`, spaces, dashes, parentheses).
  - `orderId`: 1 to 100 characters.
  - `itemId`: 1 to 100 characters.
  - `itemName`: 1 to 200 characters.
  - `quantity`: positive integer between 1 and 10000.
- **Success Response (`201`)**:
  Returns `{ "success": true, "data": { ...createdRequest } }`.
- **Error Responses**:
  - `400 VALIDATION_ERROR`: Missing/invalid fields or `quantity <= 0`.
  - `409 DUPLICATE_LIVE_REQUEST`: An active request for `(orderId, itemId)` exists in `OPEN`, `IN_REVIEW`, or `APPROVED`.
- **Business Rules**: BR-03 (one live request per order-item).

---

### 4. List Return Requests
- **Method & URL**: `GET /api/requests`
- **Purpose**: Server-side search, filtering, sorting, and pagination over active (`removedAt IS NULL`) requests.
- **Query Parameters**:
  - `search` (string, optional): Case-insensitive substring match across `customerName`, `customerEmail`, `orderId`, and `reference`.
  - `status` (enum, optional): `OPEN` | `IN_REVIEW` | `APPROVED` | `REJECTED` | `COMPLETED`.
  - `reason` (enum, optional): `DAMAGED` | `WRONG_ITEM` | `SIZE_ISSUE` | `NOT_AS_DESCRIBED` | `CHANGED_MIND`.
  - `sortBy` (enum, optional, default `createdAt`): Allowlisted fields: `createdAt` | `updatedAt` | `reference` | `status`.
  - `sortOrder` (enum, optional, default `desc`): `asc` | `desc` (case-insensitive).
  - `page` (integer, optional, default `1`, min `1`).
  - `limit` (integer, optional, default `10`, min `1`, max `100`).
- **Success Response (`200`)**:
  ```json
  {
    "success": true,
    "data": {
      "items": [ ... ],
      "pagination": {
        "page": 1,
        "limit": 10,
        "total": 32,
        "totalPages": 4,
        "hasNextPage": true,
        "hasPrevPage": false
      }
    }
  }
  ```
- **Error Responses**:
  - `400 VALIDATION_ERROR`: Unrecognized `status`, `reason`, `sortBy`, `sortOrder`, or out-of-range `page`/`limit`.

---

### 5. Get Return Request Details
- **Method & URL**: `GET /api/requests/[id]`
- **Purpose**: Retrieves a single active return request and its notes ordered chronologically (`createdAt ASC`).
- **Success Response (`200`)**:
  ```json
  {
    "success": true,
    "data": {
      "id": "uuid",
      "reference": "RD-00001",
      "customerName": "Aarav Mehta",
      "customerEmail": "aarav.mehta@example.com",
      "customerPhone": "+1-555-0142",
      "orderId": "ORD-1024",
      "itemId": "SKU-ERG-01",
      "itemName": "Ergonomic Footrest",
      "quantity": 1,
      "reason": "DAMAGED",
      "status": "IN_REVIEW",
      "resolution": null,
      "refundAmount": null,
      "createdAt": "2026-11-26T09:00:00.000Z",
      "updatedAt": "2026-11-26T11:30:00.000Z",
      "notes": [
        {
          "id": "uuid",
          "requestId": "uuid",
          "content": "Customer shared photo of cracked corner.",
          "createdAt": "2026-11-26T11:30:00.000Z"
        }
      ]
    }
  }
  ```
- **Error Responses**:
  - `400 INVALID_ID`: `id` is not a valid UUID.
  - `404 REQUEST_NOT_FOUND`: Request does not exist or has been soft-removed.

---

### 6. Update Return Request Details
- **Method & URL**: `PATCH /api/requests/[id]`
- **Purpose**: Updates customer, order, item, quantity, or reason fields for an unlocked (`OPEN` or `IN_REVIEW`) request.
- **Protected Fields**: Clients cannot alter system-managed fields (`id`, `reference`, `status`, `createdAt`, `updatedAt`, `removedAt`); any supplied protected fields are excluded from update schemas.
- **Request Body** (at least one editable field required):
  ```json
  {
    "customerName": "Aarav Mehta",
    "customerEmail": "aarav.new@example.com",
    "customerPhone": "+1-555-0199",
    "orderId": "ORD-1024",
    "itemId": "SKU-ERG-01",
    "itemName": "Ergonomic Footrest Pro",
    "quantity": 2,
    "reason": "NOT_AS_DESCRIBED"
  }
  ```
- **Success Response (`200`)**: Returns updated request object.
- **Error Responses**:
  - `400 INVALID_ID` / `400 VALIDATION_ERROR`: Invalid UUID or invalid/empty update payload.
  - `404 REQUEST_NOT_FOUND`: Request missing or soft-removed.
  - `409 REQUEST_ALREADY_DECIDED`: Request is `APPROVED`, `REJECTED`, or `COMPLETED` (BR-04; legacy alias `REQUEST_LOCKED` supported).
  - `409 DUPLICATE_LIVE_REQUEST`: Updated `(orderId, itemId)` conflicts with another live request (BR-03).

---

### 7. Soft-Delete (Remove) Return Request
- **Method & URL**: `DELETE /api/requests/[id]`
- **Purpose**: Soft-removes an `OPEN` or `REJECTED` request from the active desk by setting `removedAt`.
- **Success Response (`200`)**:
  ```json
  {
    "success": true,
    "data": {
      "id": "uuid",
      "reference": "RD-00001",
      "removedAt": "2026-11-27T12:00:00.000Z"
    }
  }
  ```
- **Error Responses**:
  - `400 INVALID_ID`: Invalid UUID.
  - `404 REQUEST_NOT_FOUND`: Request missing or already removed.
  - `409 REMOVAL_NOT_ALLOWED`: Request is `IN_REVIEW`, `APPROVED`, or `COMPLETED` (BR-05; legacy alias `CANNOT_REMOVE_REQUEST` supported).

---

### 8. Transition Request Status
- **Method & URL**: `PATCH /api/requests/[id]/status`
- **Purpose**: Transitions a request through allowed lifecycle states (BR-01) and records resolution/refund on approval (BR-02).
- **Request Body**:
  - Non-approval transitions:
    ```json
    { "status": "IN_REVIEW" }
    ```
    or `{ "status": "REJECTED" }` or `{ "status": "COMPLETED" }`.
  - Approval (`REFUND`):
    ```json
    {
      "status": "APPROVED",
      "resolution": "REFUND",
      "refundAmount": 49.99
    }
    ```
  - Approval (`REPLACEMENT` or `STORE_CREDIT`):
    ```json
    {
      "status": "APPROVED",
      "resolution": "REPLACEMENT",
      "refundAmount": null
    }
    ```
- **Success Response (`200`)**: Returns updated request object with `notes`.
- **Error Responses**:
  - `400 INVALID_ID` / `400 VALIDATION_ERROR`: Invalid UUID or payload types.
  - `400 RESOLUTION_REQUIRED`: Missing resolution when transitioning to `APPROVED`.
  - `400 REFUND_AMOUNT_REQUIRED`: Resolution is `REFUND` but refund amount is omitted.
  - `400 INVALID_REFUND_AMOUNT`: Refund amount is non-positive or invalid.
  - `400 REFUND_AMOUNT_NOT_ALLOWED`: Refund amount supplied when resolution is `REPLACEMENT` or `STORE_CREDIT`.
  - `400 INVALID_RESOLUTION`: Resolution supplied on non-approval transition.
  - `404 REQUEST_NOT_FOUND`: Request missing or soft-removed.
  - `409 INVALID_STATUS_TRANSITION`: Transition violates BR-01.

---

### 9. Add Internal Note
- **Method & URL**: `POST /api/requests/[id]/notes`
- **Purpose**: Appends an immutable internal note to an active request (allowed in all active statuses).
- **Request Body**:
  ```json
  {
    "content": "Verified tracking number; warehouse confirmed package arrived."
  }
  ```
- **Success Response (`201`)**:
  ```json
  {
    "success": true,
    "data": {
      "id": "uuid",
      "requestId": "uuid",
      "content": "Verified tracking number; warehouse confirmed package arrived.",
      "createdAt": "2026-11-27T12:05:00.000Z"
    }
  }
  ```
- **Error Responses**:
  - `400 INVALID_ID` / `400 VALIDATION_ERROR`: Invalid UUID or blank note content.
  - `404 REQUEST_NOT_FOUND`: Request missing or soft-removed.
- **Note**: No `PATCH` or `DELETE` endpoints exist for notes (BR-06).
