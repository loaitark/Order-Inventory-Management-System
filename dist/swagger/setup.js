"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.swaggerPaths = void 0;
exports.setupSwagger = setupSwagger;
const helmet_1 = __importDefault(require("helmet"));
const swagger_ui_express_1 = __importDefault(require("swagger-ui-express"));
const index_1 = require("../config/index");
const openapi_1 = require("./openapi");
const DOCS_PATH = '/api-docs';
const SPEC_PATH = '/api-docs.json';
function setupSwagger(app) {
    app.get(SPEC_PATH, (_req, res) => {
        res.json(openapi_1.openApiDocument);
    });
    app.use(DOCS_PATH, (0, helmet_1.default)({
        contentSecurityPolicy: false,
        crossOriginEmbedderPolicy: false,
    }), swagger_ui_express_1.default.serve, swagger_ui_express_1.default.setup(openapi_1.openApiDocument, {
        customSiteTitle: `${index_1.config.APP_NAME} API Docs`,
        swaggerOptions: {
            persistAuthorization: true,
            displayRequestDuration: true,
            filter: true,
            tryItOutEnabled: true,
        },
    }));
}
exports.swaggerPaths = {
    docs: DOCS_PATH,
    spec: SPEC_PATH,
};
