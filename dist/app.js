"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const index_1 = require("./config/index");
const logger_1 = require("./utils/logger");
const error_middleware_1 = require("./middleware/error.middleware");
const health_routes_1 = __importDefault(require("./modules/health/health.routes"));
const auth_routes_1 = __importDefault(require("./modules/auth/auth.routes"));
const product_routes_1 = __importDefault(require("./modules/products/product.routes"));
const order_routes_1 = __importDefault(require("./modules/orders/order.routes"));
const setup_1 = require("./swagger/setup");
function createApp() {
    const app = (0, express_1.default)();
    app.use((0, helmet_1.default)());
    app.use((0, cors_1.default)({
        origin: index_1.config.NODE_ENV === 'production' ? false : true,
        credentials: true,
    }));
    app.use(express_1.default.json({ limit: '10mb' }));
    app.use(express_1.default.urlencoded({ extended: true, limit: '10mb' }));
    app.use(error_middleware_1.correlationIdMiddleware);
    app.use((0, morgan_1.default)(index_1.config.NODE_ENV === 'production' ? 'combined' : 'dev', {
        stream: logger_1.morganStream,
    }));
    (0, setup_1.setupSwagger)(app);
    app.use(health_routes_1.default);
    app.use(auth_routes_1.default);
    app.use(product_routes_1.default);
    app.use(order_routes_1.default);
    app.use(error_middleware_1.notFoundHandler);
    app.use(error_middleware_1.globalErrorHandler);
    return app;
}
exports.default = createApp;
