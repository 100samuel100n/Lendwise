"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const http_1 = require("./common/http");
const rate_limit_middleware_1 = require("./common/rate-limit.middleware");
const feature_modules_1 = require("./feature.modules");
const realtime_module_1 = require("./infrastructure/realtime/realtime.module");
let AppModule = class AppModule {
    configure(c) { c.apply(rate_limit_middleware_1.RateLimitMiddleware).forRoutes('*'); }
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({ imports: [...feature_modules_1.FEATURE_MODULES, realtime_module_1.GatewayModule], providers: [{ provide: core_1.APP_FILTER, useClass: http_1.AllExceptionsFilter }] })
], AppModule);
//# sourceMappingURL=app.module.js.map