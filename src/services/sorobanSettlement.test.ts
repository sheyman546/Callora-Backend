import assert from 'node:assert/strict';
import {
  buildSorobanSettlementInvocation,
  createSorobanRpcSettlementClient,
  normalizeSorobanError,
<<<<<<< Updated upstream
  normalizeSorobanRpcError,
=======
  normalizeSorobanErrorMessage,
  SorobanNetworkError,
  SorobanSimulationError,
  SorobanContractError,
  SorobanTimeoutError,
  SorobanValidationError,
  SorobanError,
  isSorobanError,
>>>>>>> Stashed changes
} from './sorobanSettlement.js';
import {
  SorobanError,
  SorobanNetworkError,
  SorobanValidationError,
  SorobanInsufficientFundsError,
  SorobanRateLimitError,
} from '../errors/index.js';

describe('buildSorobanSettlementInvocation', () => {
  test('assembles the distribute invocation with a stroops amount', () => {
    const invocation = buildSorobanSettlementInvocation(
      'contract_123',
      'GDEVADDRESS1234567890ABCDEFGHIJKLMNOPQRSTUVWX1234567890',
      12.3456789,
    );

    assert.deepEqual(invocation, {
      contractId: 'contract_123',
      function: 'distribute',
      args: [
        {
          type: 'address',
          value: 'GDEVADDRESS1234567890ABCDEFGHIJKLMNOPQRSTUVWX1234567890',
        },
        {
          type: 'i128',
          value: '123456789',
        },
      ],
    });
  });

  test('rejects non-positive settlement amounts', () => {
    assert.throws(
      () => buildSorobanSettlementInvocation('contract_123', 'GDEVADDRESS', 0),
      /greater than zero/
    );
  });
});

describe('normalizeSorobanError', () => {
  test('extracts nested error messages', () => {
    const message = normalizeSorobanError({
      error: {
        details: [
          { message: ' host trap: balance too low ' },
        ],
      },
    });

    assert.equal(message, 'host trap: balance too low');
  });

  test('falls back when the payload has no message', () => {
    assert.equal(normalizeSorobanError({ foo: 'bar' }, 'fallback message'), 'fallback message');
  });

  test('normalizes network-related errors', () => {
    const timeoutError = normalizeSorobanError('Request timeout');
    assert.ok(timeoutError instanceof SorobanTimeoutError);
    assert.equal(timeoutError.code, 'SOROBAN_TIMEOUT_ERROR');
    assert.equal(timeoutError.message, 'Request timeout');

    const connectionError = normalizeSorobanError(new Error('ECONNREFUSED connection refused'));
    assert.ok(connectionError instanceof SorobanNetworkError);
    assert.equal(connectionError.code, 'SOROBAN_NETWORK_ERROR');
  });

  test('normalizes simulation errors', () => {
    const simError = normalizeSorobanError({
      result: {
        error: {
          message: 'Transaction simulation failed'
        }
      }
    });
    assert.ok(simError instanceof SorobanSimulationError);
    assert.equal(simError.code, 'SOROBAN_SIMULATION_ERROR');
    assert.equal(simError.message, 'Transaction simulation failed');
  });

  test('normalizes contract errors', () => {
    const contractError = normalizeSorobanError({
      result: {
        error: {
          message: 'host trap: balance too low'
        }
      }
    });
    assert.ok(contractError instanceof SorobanContractError);
    assert.equal(contractError.code, 'SOROBAN_CONTRACT_ERROR');
    assert.equal(contractError.message, 'host trap: balance too low');
  });

  test('normalizes validation errors', () => {
    const validationError = normalizeSorobanError({
      error: {
        code: -32602,
        message: 'Invalid params'
      }
    });
    assert.ok(validationError instanceof SorobanValidationError);
    assert.equal(validationError.code, 'SOROBAN_VALIDATION_ERROR');
  });

  test('falls back to generic SorobanError', () => {
    const genericError = normalizeSorobanError({ foo: 'bar' }, 'fallback message');
    assert.ok(genericError instanceof SorobanError);
    assert.equal(genericError.code, 'SOROBAN_UNKNOWN_ERROR');
    assert.equal(genericError.message, 'fallback message');
  });

  test('preserves original error in originalError property', () => {
    const originalError = new Error('Original error');
    const normalized = normalizeSorobanError(originalError);
    assert.equal(normalized.originalError, originalError);
  });
});

describe('normalizeSorobanErrorMessage', () => {
  test('returns just the message string for backward compatibility', () => {
    const message = normalizeSorobanErrorMessage({
      error: {
        details: [
          { message: ' host trap: balance too low ' },
        ],
      },
    });

    assert.equal(message, 'host trap: balance too low');
  });

  test('falls back when the payload has no message', () => {
    assert.equal(normalizeSorobanErrorMessage({ foo: 'bar' }, 'fallback message'), 'fallback message');
  });
});

describe('isSorobanError', () => {
  test('identifies SorobanError instances', () => {
    const error = normalizeSorobanError('test error');
    assert.ok(isSorobanError(error));
    assert.ok(!isSorobanError(new Error('regular error')));
    assert.ok(!isSorobanError('string error'));
    assert.ok(!isSorobanError(null));
    assert.ok(!isSorobanError(undefined));
  });
});

describe('SorobanRpcSettlementClient', () => {
  test('posts a simulated Soroban invocation without hitting a public endpoint', async () => {
    const fetchImpl = jest.fn(async (_url: string, _init?: RequestInit) => ({
      ok: true,
      status: 200,
      json: async () => ({ result: { transactionHash: '0xsettlement123' } }),
    }));

    const client = createSorobanRpcSettlementClient({
      rpcUrl: 'http://soroban-rpc.internal',
      contractId: 'contract_abc',
      fetchImpl: fetchImpl as unknown as typeof fetch,
      requestIdFactory: () => 'req-fixed',
      sourceAccount: 'G_SOURCE_ACCOUNT',
      networkPassphrase: 'Test SDF Network ; September 2015',
    });

    const result = await client.distribute('G_DEVELOPER_ACCOUNT', 5.25);

    assert.equal(result.success, true);
    assert.equal(result.txHash, '0xsettlement123');
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    assert.equal(url, 'http://soroban-rpc.internal');
    assert.equal(init.method, 'POST');
    assert.equal((init.headers as Record<string, string>)['content-type'], 'application/json');

    assert.deepEqual(JSON.parse(String(init.body)), {
      jsonrpc: '2.0',
      id: 'req-fixed',
      method: 'simulateTransaction',
      params: {
        invocation: {
          contractId: 'contract_abc',
          function: 'distribute',
          args: [
            { type: 'address', value: 'G_DEVELOPER_ACCOUNT' },
            { type: 'i128', value: '52500000' },
          ],
        },
        sourceAccount: 'G_SOURCE_ACCOUNT',
        networkPassphrase: 'Test SDF Network ; September 2015',
      },
    });
  });

  test('normalizes simulation failures returned by Soroban RPC', async () => {
    const fetchImpl = (async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        result: {
          error: {
            message: ' simulation rejected ',
          },
        },
      }),
    })) as unknown as typeof fetch;

    const client = createSorobanRpcSettlementClient({
      rpcUrl: 'http://soroban-rpc.internal',
      contractId: 'contract_abc',
      fetchImpl,
    });

    const result = await client.distribute('G_DEVELOPER_ACCOUNT', 8);

    assert.deepEqual(result, {
      success: false,
      error: 'Simulation failed: simulation rejected',
    });
  });

  test('normalizes thrown transport errors', async () => {
    const fetchImpl = (async () => {
      throw { error: { message: ' socket hang up ' } };
    }) as unknown as typeof fetch;

    const client = createSorobanRpcSettlementClient({
      rpcUrl: 'http://soroban-rpc.internal',
      contractId: 'contract_abc',
      fetchImpl,
    });

    const result = await client.distribute('G_DEVELOPER_ACCOUNT', 3);

    assert.deepEqual(result, {
      success: false,
      error: 'Soroban RPC request failed: socket hang up',
    });
  });

  test('retries transient request failures when retry delays are configured', async () => {
    const fetchImpl = jest.fn()
      .mockRejectedValueOnce(new Error('temporary outage'))
      .mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ result: { transactionHash: '0xretried' } }),
      });

    const client = createSorobanRpcSettlementClient({
      rpcUrl: 'http://soroban-rpc.internal',
      contractId: 'contract_abc',
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryDelaysMs: [0],
    });

    const result = await client.distribute('G_DEVELOPER_ACCOUNT', 7);

    assert.equal(result.success, true);
    assert.equal(result.txHash, '0xretried');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe('normalizeSorobanRpcError', () => {
  test('normalizes network errors to SorobanNetworkError', () => {
    const networkErrors = [
      new Error('ECONNREFUSED'),
      new Error('socket hang up'),
      new Error('connection refused'),
      new Error('network unreachable'),
      new Error('timeout'),
      new Error('fetch failed'),
      { message: 'connection timeout' },
    ];

    networkErrors.forEach(error => {
      assert.throws(
        () => normalizeSorobanRpcError(error),
        (err) => {
          return err instanceof SorobanNetworkError && 
                 err.code === 'SOROBAN_NETWORK_UNAVAILABLE' &&
                 err.message.includes('Soroban network error:');
        }
      );
    });
  });

  test('normalizes rate limit errors to SorobanRateLimitError', () => {
    const rateLimitErrors = [
      { message: 'rate limit exceeded' },
      { message: 'too many requests' },
      { message: 'quota exceeded' },
      { message: 'throttled' },
      { message: 'HTTP 429' },
    ];

    rateLimitErrors.forEach(error => {
      assert.throws(
        () => normalizeSorobanRpcError(error),
        (err) => {
          return err instanceof SorobanRateLimitError && 
                 err.code === 'SOROBAN_RATE_LIMIT_EXCEEDED' &&
                 err.message.includes('Soroban rate limit exceeded:');
        }
      );
    });
  });

  test('normalizes validation errors to SorobanValidationError', () => {
    const validationErrors = [
      { message: 'txMALFORMED' },
      { message: 'txSOROBAN_INVALID' },
      { message: 'invalid transaction' },
      { message: 'malformed transaction' },
      { message: 'BAD_AUTH' },
      { message: 'EXTEND_FOOTPRINT_TTL_MALFORMED' },
    ];

    validationErrors.forEach(error => {
      assert.throws(
        () => normalizeSorobanRpcError(error),
        (err) => {
          return err instanceof SorobanValidationError && 
                 err.code === 'SOROBAN_VALIDATION_FAILED' &&
                 err.message.includes('Soroban validation error:');
        }
      );
    });
  });

  test('normalizes insufficient funds errors to SorobanInsufficientFundsError', () => {
    const insufficientFundsErrors = [
      { message: 'insufficient balance' },
      { message: 'balance too low' },
      { message: 'underfunded' },
      { message: 'INSUFFICIENT_FEE' },
      { message: 'not enough lumens' },
    ];

    insufficientFundsErrors.forEach(error => {
      assert.throws(
        () => normalizeSorobanRpcError(error),
        (err) => {
          return err instanceof SorobanInsufficientFundsError && 
                 err.code === 'SOROBAN_INSUFFICIENT_BALANCE' &&
                 err.message.includes('Insufficient funds for Soroban operation:');
        }
      );
    });
  });

  test('normalizes resource limit errors to SorobanError', () => {
    const resourceLimitErrors = [
      { message: 'LIMIT_EXCEEDED' },
      { message: 'RESOURCE_LIMIT_EXCEEDED' },
      { message: 'budget exceeded' },
      { message: 'instruction limit exceeded' },
      { message: 'INVOKE_HOST_FUNCTION_RESOURCE_LIMIT_EXCEEDED' },
    ];

    resourceLimitErrors.forEach(error => {
      assert.throws(
        () => normalizeSorobanRpcError(error),
        (err) => {
          return err instanceof SorobanError && 
                 err.code === 'SOROBAN_RESOURCE_LIMIT_EXCEEDED' &&
                 err.message.includes('Soroban resource limit exceeded:');
        }
      );
    });
  });

  test('normalizes host errors to SorobanError', () => {
    const hostErrors = [
      { message: 'HostError(Budget, LimitExceeded)' },
      { message: 'host trap: balance too low' },
      { message: 'HOST_ERROR' },
      { message: 'environment error' },
      { message: 'WASM error' },
    ];

    hostErrors.forEach(error => {
      assert.throws(
        () => normalizeSorobanRpcError(error),
        (err) => {
          return err instanceof SorobanError && 
                 err.code === 'SOROBAN_HOST_ERROR' &&
                 err.message.includes('Soroban host environment error:');
        }
      );
    });
  });

  test('normalizes contract execution errors to SorobanError', () => {
    const contractExecutionErrors = [
      { message: 'INVOKE_HOST_FUNCTION_TRAPPED' },
      { message: 'contract panicked' },
      { message: 'panic: assertion failed' },
      { message: 'trap: host trap' },
      { message: 'CONTRACT_ERROR' },
    ];

    contractExecutionErrors.forEach(error => {
      assert.throws(
        () => normalizeSorobanRpcError(error),
        (err) => {
          return err instanceof SorobanError && 
                 err.code === 'SOROBAN_CONTRACT_EXECUTION_FAILED' &&
                 err.message.includes('Soroban contract execution error:');
        }
      );
    });
  });

  test('normalizes unknown errors to generic SorobanError', () => {
    const unknownErrors = [
      { message: 'some unknown error' },
      { error: { details: 'unrecognized error format' } },
      'string error',
      null,
      undefined,
    ];

    unknownErrors.forEach(error => {
      assert.throws(
        () => normalizeSorobanRpcError(error),
        (err) => {
          return err instanceof SorobanError && 
                 err.code === 'SOROBAN_RPC_ERROR' &&
                 err.message.includes('Soroban RPC error:');
        }
      );
    });
  });

  test('handles nested error structures', () => {
    const nestedError = {
      error: {
        details: [
          { 
            message: 'HostError(Budget, LimitExceeded): instruction limit exceeded' 
          }
        ]
      }
    };

    assert.throws(
      () => normalizeSorobanRpcError(nestedError),
      (err) => {
        return err instanceof SorobanError && 
               err.code === 'SOROBAN_RESOURCE_LIMIT_EXCEEDED';
      }
    );
  });

  test('preserves original error message in normalized error', () => {
    const originalError = { message: '  txMALFORMED: invalid signature  ' };
    
    assert.throws(
      () => normalizeSorobanRpcError(originalError),
      (err) => {
        return err instanceof SorobanValidationError && 
               err.message.includes('txMALFORMED: invalid signature');
      }
    );
  });
});