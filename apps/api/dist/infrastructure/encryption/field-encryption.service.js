"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FieldEncryption = exports.KMS = void 0;
exports.createKms = createKms;
const common_1 = require("@nestjs/common");
const config_1 = require("../../config/config");
const kms_1 = require("./kms");
const envelope_1 = require("./envelope");
exports.KMS = Symbol('KMS');
function createKms(c) {
    if (c.KMS_PROVIDER === 'aws') {
        if (!c.AWS_REGION)
            throw new Error('AWS_REGION required for aws KMS');
        return new kms_1.AwsKmsProvider(c.AWS_REGION, {
            [c.KMS_KEY_ID_DOCUMENTS]: process.env.KMS_ARN_DOCUMENTS ?? c.KMS_KEY_ID_DOCUMENTS,
            [c.KMS_KEY_ID_FIELDS]: process.env.KMS_ARN_FIELDS ?? c.KMS_KEY_ID_FIELDS,
            [c.KMS_KEY_ID_VAULT]: process.env.KMS_ARN_VAULT ?? c.KMS_KEY_ID_VAULT,
        });
    }
    return new kms_1.LocalKmsProvider(c.LOCAL_KMS_MASTER_KEY);
}
/** Field-level authenticated encryption for RESTRICTED data kept in the main DB (bank accounts, TOTP secrets). */
let FieldEncryption = class FieldEncryption {
    cfg;
    envelope;
    blindKey;
    constructor(kms, cfg) {
        this.cfg = cfg;
        this.envelope = new envelope_1.EnvelopeCrypto(kms);
        this.blindKey = Buffer.from(cfg.BLIND_INDEX_KEY, 'utf8');
    }
    encrypt(value, aad) {
        return this.envelope.encryptString(value, this.cfg.KMS_KEY_ID_FIELDS, aad);
    }
    decrypt(packed, aad) {
        return this.envelope.decryptString(packed, aad);
    }
    blind(purpose, value) {
        return (0, envelope_1.blindIndex)(this.blindKey, purpose, value);
    }
};
exports.FieldEncryption = FieldEncryption;
exports.FieldEncryption = FieldEncryption = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(exports.KMS)),
    __param(1, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [Object, Object])
], FieldEncryption);
//# sourceMappingURL=field-encryption.service.js.map