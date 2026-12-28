# CORS Configuration

## Overview

The API has been configured with CORS (Cross-Origin Resource Sharing) to support credential-based authentication between the frontend and backend applications.

## Configuration Details

Located in `apps/api/src/main.ts`:

```typescript
app.enableCors({
  origin: config.get('FRONTEND_URL', { infer: true }),
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['Set-Cookie'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
});
```

## Settings Explained

### `origin`
- **Value**: `FRONTEND_URL`, checked at startup in `src/config/env.validation.ts`. It defaults to `http://localhost:3000`, except in production, where it is required
- **Purpose**: Specifies which domain(s) are allowed to make requests to the API
- **Environment Variable**: Set `FRONTEND_URL` in `.env` file
- **Development**: `http://localhost:3000` (Next.js default port)
- **Production**: Set to your deployed frontend URL (e.g., `https://app.easyreachout.com`)

### `credentials`
- **Value**: `true`
- **Purpose**: Allows the browser to include credentials (cookies, authorization headers) in cross-origin requests
- **Required for**: HttpOnly cookies used for JWT token storage

### `allowedHeaders`
- **Value**: `['Content-Type', 'Authorization']`
- **Purpose**: Specifies which HTTP headers can be used in requests
- **Content-Type**: Required for JSON request bodies
- **Authorization**: Required for Bearer token authentication (if used)

### `exposedHeaders`
- **Value**: `['Set-Cookie']`
- **Purpose**: Makes the Set-Cookie header accessible to the frontend JavaScript
- **Required for**: Frontend to detect when authentication cookies are set

### `methods`
- **Value**: `['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']`
- **Purpose**: Specifies which HTTP methods are allowed in cross-origin requests
- **OPTIONS**: Automatically handles preflight requests

## Security Implications

1. **Credential Support**: With `credentials: true`, the browser will send cookies with every request to the API
2. **Origin Restriction**: Only the specified origin can access the API with credentials
3. **HttpOnly Cookies**: Combined with httpOnly cookie flags, prevents XSS attacks from stealing tokens
4. **SameSite Strict**: Cookie SameSite=Strict setting (in auth controller) adds CSRF protection

## Environment Setup

### Development
Add to `apps/api/.env`:
```
FRONTEND_URL=http://localhost:3000
```

### Production
Set the environment variable to your production frontend URL:
```
FRONTEND_URL=https://app.easyreachout.com
```

## Testing CORS

You can test CORS manually using curl:

```bash
# Test preflight request
curl -X OPTIONS http://localhost:3001/auth/login \
  -H "Origin: http://localhost:3000" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type" \
  -v

# Test actual request with origin
curl -X GET http://localhost:3001/health \
  -H "Origin: http://localhost:3000" \
  -v
```

Look for these headers in the response:
- `Access-Control-Allow-Origin: http://localhost:3000`
- `Access-Control-Allow-Credentials: true`
- `Access-Control-Allow-Methods: GET,POST,PUT,DELETE,PATCH,OPTIONS`
- `Access-Control-Allow-Headers: Content-Type,Authorization`
- `Access-Control-Expose-Headers: Set-Cookie`

## Requirements Satisfied

✅ **Requirement 8.1**: CORS configured with `credentials: true`  
✅ **Requirement 8.2**: CORS origin set to frontend domain via environment variable  
✅ **Requirement 8.3**: Allowed headers include Content-Type and Authorization  
✅ **Requirement 8.4**: Exposed headers include Set-Cookie  
✅ **Requirement 8.5**: Preflight OPTIONS requests handled via methods configuration  
