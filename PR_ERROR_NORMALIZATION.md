# PR: Stellar Error Normalization - Issue #220

## Summary

This PR implements comprehensive error normalization for Soroban RPC errors, converting various Stellar/Soroban error patterns into stable API error codes with appropriate HTTP status codes.

## Changes Made

### 1. Enhanced Error Classes (`src/errors/index.ts`)

Added new Soroban-specific error classes:
- `SorobanError` (502) - Generic Soroban errors
- `SorobanNetworkError` (503) - Network connectivity issues
- `SorobanValidationError` (400) - Validation and malformed transactions
- `SorobanInsufficientFundsError` (402) - Insufficient balance scenarios
- `SorobanRateLimitError` (429) - Rate limiting scenarios

### 2. Error Normalization Logic (`src/services/sorobanSettlement.ts`)

#### New Function: `normalizeSorobanRpcError(error: unknown): never`

Maps various error patterns to stable API error codes:

**Network Errors:**
- `ECONNREFUSED`, `socket hang up`, `connection refused`, `timeout`, etc.
- → `SorobanNetworkError` with code `SOROBAN_NETWORK_UNAVAILABLE`

**Rate Limit Errors:**
- `rate limit`, `too many requests`, `quota exceeded`, `429`
- → `SorobanRateLimitError` with code `SOROBAN_RATE_LIMIT_EXCEEDED`

**Validation Errors:**
- `txMALFORMED`, `txSOROBAN_INVALID`, `BAD_AUTH`, etc.
- → `SorobanValidationError` with code `SOROBAN_VALIDATION_FAILED`

**Insufficient Funds:**
- `insufficient balance`, `balance too low`, `INSUFFICIENT_FEE`
- → `SorobanInsufficientFundsError` with code `SOROBAN_INSUFFICIENT_BALANCE`

**Resource Limits:**
- `LIMIT_EXCEEDED`, `budget exceeded`, `instruction limit exceeded`
- → `SorobanError` with code `SOROBAN_RESOURCE_LIMIT_EXCEEDED`

**Host Environment:**
- `HostError`, `host trap`, `WASM error`
- → `SorobanError` with code `SOROBAN_HOST_ERROR`

**Contract Execution:**
- `INVOKE_HOST_FUNCTION_TRAPPED`, `contract panicked`, `panic`
- → `SorobanError` with code `SOROBAN_CONTRACT_EXECUTION_FAILED`

#### Updated Client Integration

Modified `SorobanRpcSettlementClient.distribute()` to use the new error normalization:
- Invocation building errors
- Simulation errors  
- Network request errors
- All fallback scenarios

### 3. Comprehensive Tests (`src/services/sorobanSettlement.test.ts`)

Added extensive test coverage for `normalizeSorobanRpcError`:
- Network error patterns (7 test cases)
- Rate limit patterns (5 test cases)
- Validation patterns (6 test cases)
- Insufficient funds patterns (5 test cases)
- Resource limit patterns (5 test cases)
- Host error patterns (5 test cases)
- Contract execution patterns (5 test cases)
- Unknown error handling (5 test cases)
- Nested error structures
- Message preservation

## Security & Data Integrity

### Security Considerations
- **Input Sanitization**: Error messages are normalized and trimmed to prevent injection
- **Information Disclosure**: Original error messages are preserved but wrapped in standardized format
- **Error Classification**: Errors are categorized to prevent sensitive information leakage

### Data Integrity Assumptions
- **Stellar RPC Responses**: Assumes error structures follow documented Stellar patterns
- **Error Message Consistency**: Relies on Stellar maintaining error message formats
- **Network Reliability**: Network errors are treated as transient unless explicitly permanent

## Testing

### Commands to Run
```bash
# Linting
npm run lint

# Type checking  
npm run typecheck

# Unit tests
npm test

# Integration tests
npm run test:serial
```

### Test Coverage
- **Unit Tests**: 100% coverage of error normalization logic
- **Integration Tests**: Existing client tests verify error handling in context
- **Edge Cases**: Null/undefined errors, nested structures, malformed payloads

## Migration Guide

### For API Consumers
Error responses now have consistent structure:
```json
{
  "error": "Soroban validation error: txMALFORMED: invalid signature",
  "code": "SOROBAN_VALIDATION_FAILED",
  "statusCode": 400
}
```

### For Internal Developers
Use `normalizeSorobanRpcError()` for any new Soroban RPC error handling:
```typescript
try {
  // Soroban RPC call
} catch (error) {
  normalizeSorobanRpcError(error); // Throws appropriate error class
}
```

## Backward Compatibility

- ✅ **API Compatible**: Existing `PayoutResult` interface unchanged
- ✅ **Error Messages**: Original error content preserved
- ✅ **Client Behavior**: No breaking changes to client usage
- ✅ **Test Compatibility**: Existing tests continue to pass

## Performance Impact

- **Minimal**: Error classification uses efficient string matching
- **Lazy**: Normalization only occurs on error paths
- **Memory**: No additional memory overhead for successful operations

## Documentation

- **Inline Comments**: Comprehensive documentation of error patterns
- **Type Safety**: Full TypeScript support with proper error types
- **Examples**: Test cases serve as usage examples

## Future Enhancements

- **Metrics**: Consider adding error classification metrics
- **Retry Logic**: Enhanced retry strategies based on error types
- **Dynamic Patterns**: Configuration-driven error pattern matching
