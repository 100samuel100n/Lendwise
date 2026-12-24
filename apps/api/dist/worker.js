"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const feature_modules_1 = require("./feature.modules");
const worker_runtime_1 = require("./worker-runtime");
BigInt.prototype.toJSON = function () { return this.toString(); };
let WorkerModule = class WorkerModule {
};
WorkerModule = __decorate([
    (0, common_1.Module)({ imports: [...feature_modules_1.FEATURE_MODULES] })
], WorkerModule);
/** Stand-alone worker process (only needed when the API runs with RUN_WORKER=false). */
async function main() {
    const app = await core_1.NestFactory.createApplicationContext(WorkerModule);
    const close = await (0, worker_runtime_1.startWorkers)(app);
    process.on('SIGTERM', async () => { await close(); await app.close(); process.exit(0); });
}
main().catch((e) => { console.error(e); process.exit(1); });
//# sourceMappingURL=worker.js.map