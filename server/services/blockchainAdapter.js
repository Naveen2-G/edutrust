import { getFabricConfigStatus, fabricConfigurationError, resolveFabricPath } from '../config/fabricConfig.js';

const unavailable = (operation, category = 'NETWORK_UNAVAILABLE') => {
  const error = new Error(`Blockchain ${operation} is unavailable`);
  error.category = category;
  error.code = 'BLOCKCHAIN_UNAVAILABLE';
  return error;
};

const classifyFabricError = error => {
  const message = String(error?.message || '').toLowerCase();
  if (error?.code === 'FABRIC_CONFIGURATION_MISSING' || error?.code === 'FABRIC_CONFIGURATION_PATH_INVALID') return error;
  if (message.includes('permission denied') || message.includes('access denied') || message.includes('authorization') || message.includes('not authorized')) return unavailable('authorization', 'AUTHORIZATION_FAILED');
  if (message.includes('certificate') || message.includes('tls') || message.includes('ssl') || message.includes('private key')) return unavailable('tls', 'TLS_CONFIGURATION_INVALID');
  if (message.includes('eof') || message.includes('unavailable') || message.includes('deadline') || message.includes('connect')) return unavailable('connection', 'TRANSPORT_UNAVAILABLE');
  return unavailable('operation', 'FABRIC_OPERATION_FAILED');
};

const validateAnchor = anchor => {
  if (!anchor || !['ASSESSMENT_RESULT', 'PARTICIPATION', 'ATTENDANCE_RECORD'].includes(anchor.recordType)) throw new Error('Invalid anchor record type');
  if (!/^[a-f0-9]{64}$/.test(anchor.recordHash)) throw new Error('Invalid anchor hash');
  if (!Number.isInteger(anchor.revisionNumber) || anchor.revisionNumber < 1) throw new Error('Invalid anchor revision');
  if (!anchor.recordReference || !anchor.institutionReference) throw new Error('Incomplete anchor reference');
};
const validateAnchorKey = anchor => {
  if (!anchor || typeof anchor.anchorKey !== 'string' || !anchor.anchorKey.trim()) throw new Error('Anchor key is required');
};
const decodeContractResult = result => {
  let decoded = JSON.parse(Buffer.from(result).toString('utf8'));
  if (decoded?.type === 'Buffer' && Array.isArray(decoded.data)) decoded = JSON.parse(Buffer.from(decoded.data).toString('utf8'));
  return decoded;
};
const unavailableAdapter = {
  async submitAnchor(anchor) { validateAnchor(anchor); throw unavailable('submission'); },
  async getAnchor(anchor) { validateAnchorKey(anchor); throw unavailable('lookup'); },
  async verifyAnchor(anchor) { validateAnchor(anchor); throw unavailable('verification'); },
  async getTransactionStatus(transactionId) { if (!transactionId) throw new Error('Transaction ID is required'); throw unavailable('transaction lookup'); },
  async getNetworkStatus() { return { status: 'UNAVAILABLE', adapter: 'fabric' }; }
};
const fabricAdapter = async () => {
  const gatewayPackage = await import('@hyperledger/fabric-gateway').catch(() => null);
  if (!gatewayPackage) return unavailableAdapter;
  return createFabricAdapter(gatewayPackage);
};
const createFabricAdapter = ({ connect, identity, signers, getConnectionOverride }) => {
  const required = ['FABRIC_MSP_ID', 'FABRIC_CERTIFICATE_PATH', 'FABRIC_PRIVATE_KEY_PATH', 'FABRIC_TLS_CERT_PATH', 'FABRIC_PEER_ENDPOINT', 'FABRIC_CHANNEL', 'FABRIC_CHAINCODE'];
  const config = Object.fromEntries(required.map(key => [key, process.env[key]]));
  const getConnection = async () => {
    if (getConnectionOverride) return getConnectionOverride();
    const status = getFabricConfigStatus();
    if (!status.valid) throw fabricConfigurationError(status);
    const fs = await import('node:fs/promises');
    const crypto = await import('node:crypto');
    const [certificate, privateKey, tlsRootCert] = await Promise.all([
      fs.readFile(resolveFabricPath(config.FABRIC_CERTIFICATE_PATH)),
      fs.readFile(resolveFabricPath(config.FABRIC_PRIVATE_KEY_PATH)),
      fs.readFile(resolveFabricPath(config.FABRIC_TLS_CERT_PATH))
    ]).catch(error => { throw classifyFabricError(error); });
    const client = await import('@grpc/grpc-js');
    const grpcClient = new client.Client(config.FABRIC_PEER_ENDPOINT, client.credentials.createSsl(tlsRootCert), config.FABRIC_TLS_SERVER_NAME ? { 'grpc.ssl_target_name_override': config.FABRIC_TLS_SERVER_NAME } : undefined);
    const identityProvider = { mspId: config.FABRIC_MSP_ID, credentials: certificate };
    const signer = signers.newPrivateKeySigner(crypto.createPrivateKey(privateKey));
    return connect({ client: grpcClient, identity: identityProvider, signer });
  };
  const payload = anchor => JSON.stringify({ anchorSchemaVersion: anchor.anchorSchemaVersion, anchorKey: anchor.anchorKey, recordType: anchor.recordType, recordReference: anchor.recordReference, revisionNumber: anchor.revisionNumber, recordHash: anchor.recordHash, canonicalizationVersion: anchor.canonicalizationVersion, institutionReference: anchor.institutionReference });
  const contract = async () => { const gateway = await getConnection(); return { gateway, contract: gateway.getNetwork(config.FABRIC_CHANNEL).getContract(config.FABRIC_CHAINCODE) }; };
  return {
    async submitAnchor(anchor) {
      validateAnchor(anchor);
      const { gateway, contract: fabricContract } = await contract();
      try {
        const submitted = await fabricContract.submitAsync('AnchorRecord', { arguments: [payload(anchor)] });
        const transactionId = submitted.getTransactionId();
        const result = decodeContractResult(submitted.getResult());
        const status = await submitted.getStatus();
        if (!status.successful) { const error = new Error(`Fabric transaction failed validation with code ${status.code}`); error.code = 'FABRIC_COMMIT_FAILED'; error.category = 'COMMIT_FAILED'; throw error; }
        return { status: 'CONFIRMED', transactionId: status.transactionId || transactionId, anchorId: result.anchorKey, confirmedAt: new Date(), blockNumber: status.blockNumber.toString() };
      } finally { gateway.close(); }
    },
    async getAnchor(anchor) {
      validateAnchorKey(anchor);
      const { gateway, contract: fabricContract } = await contract();
      try {
        try { return decodeContractResult(await fabricContract.evaluateTransaction('GetAnchor', anchor.anchorKey)); }
        catch (cause) {
          if ((cause?.message || '').includes('EDUTRUST_ANCHOR_NOT_FOUND') || (cause?.message || '').includes('Anchor not found')) { const error = new Error('Academic record anchor not found on Fabric'); error.code = 'ANCHOR_NOT_FOUND'; error.category = 'ANCHOR_NOT_FOUND'; throw error; }
          throw classifyFabricError(cause);
        }
      } finally { gateway.close(); }
    },
    async verifyAnchor(anchor) {
      validateAnchor(anchor);
      const committed = await this.getAnchor(anchor);
      const fields = ['anchorKey', 'anchorSchemaVersion', 'recordType', 'recordReference', 'revisionNumber', 'recordHash', 'canonicalizationVersion', 'institutionReference'];
      return { matches: Boolean(committed) && fields.every(field => committed[field] === anchor[field]), committed };
    },
    async getTransactionStatus(transactionId) { if (!transactionId) throw new Error('Transaction ID is required'); const error = new Error('Standalone transaction reconciliation is not configured'); error.code = 'BLOCKCHAIN_STATUS_UNAVAILABLE'; error.category = 'STATUS_RECONCILIATION_UNAVAILABLE'; throw error; },
    async getNetworkStatus() {
      let gateway;
      try { const connection = await contract(); gateway = connection.gateway; try { await connection.contract.evaluateTransaction('GetAnchor', '__edutrust_connectivity_probe__'); } catch (error) { if ((error?.message || '').includes('EDUTRUST_ANCHOR_NOT_FOUND') || (error?.message || '').includes('Anchor not found')) return { status: 'AVAILABLE', adapter: 'fabric' }; throw classifyFabricError(error); } return { status: 'AVAILABLE', adapter: 'fabric' }; }
      catch { return { status: 'UNAVAILABLE', adapter: 'fabric' }; }
      finally { gateway?.close(); }
    }
  };
};
export const getBlockchainAdapter = async () => process.env.BLOCKCHAIN_ADAPTER === 'fabric' ? fabricAdapter() : unavailableAdapter;
export const submitAnchorWithAdapter = async (adapter, anchor) => { validateAnchor(anchor); return adapter.submitAnchor(anchor); };
export { validateAnchor, validateAnchorKey, createFabricAdapter, unavailableAdapter };
