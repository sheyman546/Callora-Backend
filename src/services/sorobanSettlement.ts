import { config } from '../config/index.js';
<<<<<<< Updated upstream

export type StellarNetwork = 'testnet' | 'mainnet';
import {
  SorobanError,
  SorobanNetworkError,
  SorobanValidationError,
  SorobanInsufficientFundsError,
  SorobanRateLimitError,
} from '../errors/index.js';
=======
import {
  SorobanError,
  SorobanNetworkError,
  SorobanSimulationError,
  SorobanContractError,
  SorobanTimeoutError,
  SorobanValidationError,
  isSorobanError,
} from '../errors/index.js';

// Re-export for convenience and backward compatibility
export {
  SorobanError,
  SorobanNetworkError,
  SorobanSimulationError,
  SorobanContractError,
  SorobanTimeoutError,
  SorobanValidationError,
  isSorobanError,
};

export type StellarNetwork = 'testnet' | 'mainnet';
>>>>>>> Stashed changes

export interface PayoutResult {
  success: boolean;
  txHash?: string;
  error?: string;
  errorCode?: string;
}

export interface SorobanInvocationArg {
  type: 'address' | 'i128';
  value: string;
}

export interface SorobanSettlementInvocation {
  contractId: string;
  function: 'distribute';
  args: SorobanInvocationArg[];
}

export interface SorobanSimulationRequest {
  jsonrpc: '2.0';
  id: string;
  method: 'simulateTransaction';
  params: {
    invocation: SorobanSettlementInvocation;
    sourceAccount?: string;
    networkPassphrase?: string;
  };
}

export interface SorobanRpcSettlementClientOptions {
  rpcUrl?: string;
  contractId?: string;
  network?: StellarNetwork;
  fetchImpl?: typeof fetch;
  requestTimeoutMs?: number;
  retryDelaysMs?: number[];
  requestIdFactory?: () => string;
  sourceAccount?: string;
  networkPassphrase?: string;
}

export interface SorobanSettlementClient {
  /** Transfer USDC to developer address. */
  distribute(developerAddress: string, amountUsdc: number): Promise<PayoutResult>;
}

const USDC_STROOPS_MULTIPLIER = 10_000_000;
const DEFAULT_REQUEST_TIMEOUT_MS = 5_000;

interface ResolvedSorobanRpcSettlementClientOptions
  extends Omit<SorobanRpcSettlementClientOptions, 'rpcUrl' | 'contractId' | 'networkPassphrase'> {
  rpcUrl: string;
  contractId: string;
  networkPassphrase?: string;
}

function resolveSorobanRpcOptions(
  options: SorobanRpcSettlementClientOptions
): ResolvedSorobanRpcSettlementClientOptions {
  const selectedNetwork = options.network ?? config.stellar.network;

  if (selectedNetwork !== config.stellar.network) {
    throw new Error(
      `Configured network is '${config.stellar.network}' but settlement client requested '${selectedNetwork}'. Cross-network mixing is not allowed.`
    );
  }

  const selectedNetworkConfig = config.stellar.networks[selectedNetwork];
  const contractId = options.contractId ?? selectedNetworkConfig.settlementContractId;
  if (!contractId) {
    throw new Error(
      `Missing settlement contract ID for ${selectedNetwork}. Set STELLAR_${selectedNetwork === 'testnet' ? 'TESTNET' : 'MAINNET'}_SETTLEMENT_CONTRACT_ID.`
    );
  }

  return {
    ...options,
    rpcUrl: options.rpcUrl ?? selectedNetworkConfig.sorobanRpcUrl,
    contractId,
    networkPassphrase: options.networkPassphrase ?? selectedNetworkConfig.networkPassphrase,
  };
}

function convertUsdcToStroops(amountUsdc: number): string {
  if (!Number.isFinite(amountUsdc) || amountUsdc <= 0) {
    throw new Error('Settlement amount must be greater than zero');
  }

  const amountStroops = Math.round((amountUsdc + Number.EPSILON) * USDC_STROOPS_MULTIPLIER);
  if (amountStroops <= 0) {
    throw new Error('Settlement amount must be greater than zero');
  }

  return String(amountStroops);
}

function extractErrorMessage(error: unknown, depth = 0): string | undefined {
  if (depth > 4 || error === null || error === undefined) {
    return undefined;
  }

  if (typeof error === 'string') {
    const trimmed = error.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }

  if (error instanceof Error) {
    return extractErrorMessage(error.message, depth + 1);
  }

  if (Array.isArray(error)) {
    const messages = error
      .map((entry) => extractErrorMessage(entry, depth + 1))
      .filter((message): message is string => Boolean(message));

    return messages.length > 0 ? messages.join('; ') : undefined;
  }

  if (typeof error === 'object') {
    const record = error as Record<string, unknown>;
    const directKeys = ['message', 'detail', 'details', 'title'] as const;
    for (const key of directKeys) {
      const message = extractErrorMessage(record[key], depth + 1);
      if (message) {
        return message;
      }
    }

    const nestedKeys = ['error', 'errors', 'data', 'result'] as const;
    for (const key of nestedKeys) {
      const message = extractErrorMessage(record[key], depth + 1);
      if (message) {
        return message;
      }
    }
  }

  return undefined;
}

export function normalizeSorobanError(
  error: unknown,
  fallback = 'Unknown Soroban error'
): SorobanError {
  const message = extractErrorMessage(error) || fallback;
  const normalizedMessage = message.replace(/\s+/g, ' ').trim();

  // Classify the error type based on message content and structure
  if (typeof error === 'string' || (error instanceof Error && error.message)) {
    const errorStr = (typeof error === 'string' ? error : error.message).toLowerCase();
    
    // Network-related errors
    if (errorStr.includes('timeout') || errorStr.includes('aborted')) {
      return new SorobanTimeoutError(normalizedMessage, error);
    }
    
    if (errorStr.includes('network') || errorStr.includes('connection') || 
        errorStr.includes('socket') || errorStr.includes('dns') ||
        errorStr.includes('econnreset') || errorStr.includes('econnrefused')) {
      return new SorobanNetworkError(normalizedMessage, error);
    }
  }

  // Check for simulation errors in structured error objects
  if (typeof error === 'object' && error !== null) {
    const errorObj = error as Record<string, unknown>;
    
    // Simulation errors
    if ((errorObj.result && typeof errorObj.result === 'object' && 'error' in errorObj.result) || 
        (errorObj.error && typeof errorObj.error === 'object')) {
      const simError = (errorObj.result as Record<string, unknown>)?.error || errorObj.error;
      const simMessage = extractErrorMessage(simError) || normalizedMessage;
      
      // Contract-specific errors
      if (simMessage.toLowerCase().includes('contract') || 
          simMessage.toLowerCase().includes('host trap') ||
          simMessage.toLowerCase().includes('invoke') ||
          simMessage.toLowerCase().includes('execution')) {
        return new SorobanContractError(simMessage, error);
      }
      
      return new SorobanSimulationError(simMessage, error);
    }
    
    // Validation errors
    if ((errorObj.error && typeof errorObj.error === 'object' && (errorObj.error as Record<string, unknown>).code === -32602) ||
        (errorObj.code === -32602)) { // JSON-RPC invalid params
      return new SorobanValidationError(normalizedMessage, error);
    }
  }

  // Default fallback
  return new SorobanError(normalizedMessage, 'UNKNOWN_ERROR', error);
}

// Legacy function for backward compatibility
export function normalizeSorobanErrorMessage(
  error: unknown,
  fallback = 'Unknown Soroban error'
): string {
  const normalizedError = normalizeSorobanError(error, fallback);
  return normalizedError.message;
}

/**
 * Maps Soroban RPC errors to stable API error codes and throws appropriate error classes.
 * This function normalizes various Stellar/Soroban error patterns into consistent API errors.
 */
export function normalizeSorobanRpcError(error: unknown): never {
  const message = extractErrorMessage(error) || 'Unknown Soroban RPC error';
  const normalizedMessage = message.replace(/\s+/g, ' ').trim();

  // Network and connectivity errors
  if (isNetworkError(error, normalizedMessage)) {
    throw new SorobanNetworkError(
      `Soroban network error: ${normalizedMessage}`,
      'SOROBAN_NETWORK_UNAVAILABLE'
    );
  }

  // Rate limiting errors
  if (isRateLimitError(error, normalizedMessage)) {
    throw new SorobanRateLimitError(
      `Soroban rate limit exceeded: ${normalizedMessage}`,
      'SOROBAN_RATE_LIMIT_EXCEEDED'
    );
  }

  // Validation and malformed transaction errors
  if (isValidationError(error, normalizedMessage)) {
    throw new SorobanValidationError(
      `Soroban validation error: ${normalizedMessage}`,
      'SOROBAN_VALIDATION_FAILED'
    );
  }

  // Insufficient funds/balance errors
  if (isInsufficientFundsError(error, normalizedMessage)) {
    throw new SorobanInsufficientFundsError(
      `Insufficient funds for Soroban operation: ${normalizedMessage}`,
      'SOROBAN_INSUFFICIENT_BALANCE'
    );
  }

  // Resource limit exceeded errors
  if (isResourceLimitError(error, normalizedMessage)) {
    throw new SorobanError(
      `Soroban resource limit exceeded: ${normalizedMessage}`,
      'SOROBAN_RESOURCE_LIMIT_EXCEEDED'
    );
  }

  // Host environment errors
  if (isHostError(error, normalizedMessage)) {
    throw new SorobanError(
      `Soroban host environment error: ${normalizedMessage}`,
      'SOROBAN_HOST_ERROR'
    );
  }

  // Contract execution errors
  if (isContractExecutionError(error, normalizedMessage)) {
    throw new SorobanError(
      `Soroban contract execution error: ${normalizedMessage}`,
      'SOROBAN_CONTRACT_EXECUTION_FAILED'
    );
  }

  // Default to generic Soroban error
  throw new SorobanError(
    `Soroban RPC error: ${normalizedMessage}`,
    'SOROBAN_RPC_ERROR'
  );
}

// Helper functions to identify specific error patterns

function isNetworkError(error: unknown, message: string): boolean {
  const networkPatterns = [
    'ECONNREFUSED',
    'ENOTFOUND',
    'ETIMEDOUT',
    'socket hang up',
    'connection refused',
    'network unreachable',
    'timeout',
    'connection timeout',
    'network error',
    'fetch failed',
  ];

  return networkPatterns.some(pattern => 
    message.toLowerCase().includes(pattern.toLowerCase()) ||
    (error instanceof Error && error.message.toLowerCase().includes(pattern.toLowerCase()))
  );
}

function isRateLimitError(error: unknown, message: string): boolean {
  const rateLimitPatterns = [
    'rate limit',
    'too many requests',
    'rate limited',
    'quota exceeded',
    'throttled',
    '429',
  ];

  return rateLimitPatterns.some(pattern => 
    message.toLowerCase().includes(pattern.toLowerCase())
  );
}

function isValidationError(error: unknown, message: string): boolean {
  const validationPatterns = [
    'txMALFORMED',
    'txSOROBAN_INVALID',
    'INVALID_ACTION',
    'invalid transaction',
    'malformed transaction',
    'invalid signature',
    'BAD_AUTH',
    'EXTEND_FOOTPRINT_TTL_MALFORMED',
    'RESTORE_FOOTPRINT_MALFORMED',
  ];

  return validationPatterns.some(pattern => 
    message.toLowerCase().includes(pattern.toLowerCase())
  );
}

function isInsufficientFundsError(error: unknown, message: string): boolean {
  const insufficientFundsPatterns = [
    'insufficient balance',
    'balance too low',
    'underfunded',
    'INSUFFICIENT_FEE',
    'INSUFFICIENT_BALANCE',
    'no funds',
    'not enough lumens',
  ];

  return insufficientFundsPatterns.some(pattern => 
    message.toLowerCase().includes(pattern.toLowerCase())
  );
}

function isResourceLimitError(error: unknown, message: string): boolean {
  const resourceLimitPatterns = [
    'LIMIT_EXCEEDED',
    'RESOURCE_LIMIT_EXCEEDED',
    'budget exceeded',
    'instruction limit exceeded',
    'memory limit exceeded',
    'CPU limit exceeded',
    'INVOKE_HOST_FUNCTION_RESOURCE_LIMIT_EXCEEDED',
  ];

  return resourceLimitPatterns.some(pattern => 
    message.toLowerCase().includes(pattern.toLowerCase())
  );
}

function isHostError(error: unknown, message: string): boolean {
  const hostErrorPatterns = [
    'HostError',
    'host trap',
    'HOST_ERROR',
    'environment error',
    'vm error',
    'WASM error',
  ];

  return hostErrorPatterns.some(pattern => 
    message.toLowerCase().includes(pattern.toLowerCase())
  );
}

function isContractExecutionError(error: unknown, message: string): boolean {
  const contractExecutionPatterns = [
    'INVOKE_HOST_FUNCTION_TRAPPED',
    'contract panicked',
    'panic',
    'trap',
    'CONTRACT_ERROR',
    'execution failed',
    'contract error',
  ];

  return contractExecutionPatterns.some(pattern => 
    message.toLowerCase().includes(pattern.toLowerCase())
  );
}

export function buildSorobanSettlementInvocation(
  contractId: string,
  developerAddress: string,
  amountUsdc: number
): SorobanSettlementInvocation {
  return {
    contractId,
    function: 'distribute',
    args: [
      { type: 'address', value: developerAddress },
      { type: 'i128', value: convertUsdcToStroops(amountUsdc) },
    ],
  };
}

export class SorobanRpcSettlementClient implements SorobanSettlementClient {
  private readonly fetchImpl: typeof fetch;
  private readonly resolvedOptions: ResolvedSorobanRpcSettlementClientOptions;

  constructor(private readonly options: SorobanRpcSettlementClientOptions) {
    this.resolvedOptions = resolveSorobanRpcOptions(options);
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async distribute(developerAddress: string, amountUsdc: number): Promise<PayoutResult> {
    let invocation: SorobanSettlementInvocation;

    try {
      invocation = buildSorobanSettlementInvocation(
        this.resolvedOptions.contractId,
        developerAddress,
        amountUsdc,
      );
    } catch (error) {
<<<<<<< Updated upstream
      try {
        normalizeSorobanRpcError(error);
      } catch (normalizedError) {
        const errorMessage = normalizedError instanceof Error ? normalizedError.message : String(normalizedError);
        return {
          success: false,
          error: errorMessage,
        };
      }
=======
      const normalizedError = normalizeSorobanError(error, 'Failed to assemble Soroban settlement invocation');
>>>>>>> Stashed changes
      return {
        success: false,
        error: normalizedError.message,
        errorCode: normalizedError.code,
      };
    }

    const requestBody: SorobanSimulationRequest = {
      jsonrpc: '2.0',
      id: this.options.requestIdFactory?.() ?? `soroban-settlement-${Date.now()}`,
      method: 'simulateTransaction',
      params: {
        invocation,
        sourceAccount: this.options.sourceAccount,
        networkPassphrase: this.resolvedOptions.networkPassphrase,
      },
    };

    try {
      const response = await this.executeWithRetries(async () => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), this.options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS);

        try {
          return await this.fetchImpl(this.resolvedOptions.rpcUrl, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
            },
            body: JSON.stringify(requestBody),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timeout);
        }
      });

      if (!response.ok) {
        const httpError = new SorobanNetworkError(
          `Soroban RPC request failed: HTTP ${response.status}`,
          { status: response.status, statusText: response.statusText }
        );
        return {
          success: false,
          error: httpError.message,
          errorCode: httpError.code,
        };
      }

      const payload = await response.json() as Record<string, unknown>;
      const simulationError = this.getSimulationError(payload);
      if (simulationError) {
<<<<<<< Updated upstream
        try {
          normalizeSorobanRpcError(simulationError);
        } catch (normalizedError) {
          const errorMessage = normalizedError instanceof Error ? normalizedError.message : String(normalizedError);
          return {
            success: false,
            error: `Simulation failed: ${errorMessage}`,
          };
        }
=======
        const normalizedError = normalizeSorobanError(simulationError);
>>>>>>> Stashed changes
        return {
          success: false,
          error: `Simulation failed: ${normalizedError.message}`,
          errorCode: normalizedError.code,
        };
      }

      const txHash = this.getTransactionHash(payload);
      if (!txHash) {
        const validationError = new SorobanValidationError(
          'Simulation failed: Missing transaction hash in Soroban RPC response'
        );
        return {
          success: false,
          error: validationError.message,
          errorCode: validationError.code,
        };
      }

      return { success: true, txHash };
    } catch (error) {
<<<<<<< Updated upstream
      try {
        normalizeSorobanRpcError(error);
      } catch (normalizedError) {
        const errorMessage = normalizedError instanceof Error ? normalizedError.message : String(normalizedError);
        return {
          success: false,
          error: `Soroban RPC request failed: ${errorMessage}`,
        };
      }
=======
      const normalizedError = normalizeSorobanError(error, 'Request failed');
>>>>>>> Stashed changes
      return {
        success: false,
        error: `Soroban RPC request failed: ${normalizedError.message}`,
        errorCode: normalizedError.code,
      };
    }
  }

  private async executeWithRetries<T>(request: () => Promise<T>): Promise<T> {
    const retryDelays = this.options.retryDelaysMs ?? [];

    let lastError: unknown;
    for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
      try {
        return await request();
      } catch (error) {
        lastError = error;
        if (attempt === retryDelays.length) {
          break;
        }

        await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
      }
    }

    throw lastError;
  }

  private getSimulationError(payload: Record<string, unknown>): unknown {
    if (payload.error) {
      return payload.error;
    }

    const result = payload.result as Record<string, unknown> | undefined;
    if (!result) {
      return undefined;
    }

    if (result.error) {
      return result.error;
    }

    const results = result.results;
    if (Array.isArray(results) && results.length > 0) {
      const firstResult = results[0];
      if (firstResult && typeof firstResult === 'object' && 'error' in firstResult) {
        return (firstResult as Record<string, unknown>).error;
      }
    }

    return undefined;
  }

  private getTransactionHash(payload: Record<string, unknown>): string | undefined {
    const result = payload.result as Record<string, unknown> | undefined;
    const candidate = result?.transactionHash ?? result?.txHash ?? result?.hash;
    return typeof candidate === 'string' && candidate.length > 0 ? candidate : undefined;
  }
}

export function createSorobanRpcSettlementClient(
  options: SorobanRpcSettlementClientOptions
): SorobanRpcSettlementClient {
  return new SorobanRpcSettlementClient(options);
}

export class MockSorobanSettlementClient implements SorobanSettlementClient {
  private failureRate: number;

  /**
   * @param failureRate 0.0 to 1.0 probability of a mock failure
   */
  constructor(failureRate = 0) {
    this.failureRate = failureRate;
  }

  async distribute(developerAddress: string, _amountUsdc: number): Promise<PayoutResult> {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 50));

    if (Math.random() < this.failureRate) {
      return { success: false, error: 'Simulated contract failure' };
    }

    const mockHash = `0xmocktx_${Date.now()}_${developerAddress.substring(0, 4)}`;
    return { success: true, txHash: mockHash };
  }
}

export function createSorobanSettlementClient(failureRate = 0): MockSorobanSettlementClient {
  return new MockSorobanSettlementClient(failureRate);
}
