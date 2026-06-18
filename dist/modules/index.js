"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderRouter = exports.productRouter = exports.authRouter = void 0;
// Business modules
var auth_routes_1 = require("./auth/auth.routes");
Object.defineProperty(exports, "authRouter", { enumerable: true, get: function () { return __importDefault(auth_routes_1).default; } });
var product_routes_1 = require("./products/product.routes");
Object.defineProperty(exports, "productRouter", { enumerable: true, get: function () { return __importDefault(product_routes_1).default; } });
var order_routes_1 = require("./orders/order.routes");
Object.defineProperty(exports, "orderRouter", { enumerable: true, get: function () { return __importDefault(order_routes_1).default; } });
