"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.openApiDocument = void 0;
const index_1 = require("../config/index");
exports.openApiDocument = {
    openapi: '3.0.3',
    info: {
        title: index_1.config.APP_NAME,
        version: '1.0.0',
        description: 'REST API for order and inventory management with JWT authentication, RabbitMQ-backed async processing, idempotent order creation, and rate limiting.',
        contact: {
            name: 'API Support',
        },
    },
    servers: [
        {
            url: `http://localhost:${index_1.config.PORT}`,
            description: 'Local development',
        },
    ],
    tags: [
        { name: 'Health', description: 'Service health and readiness probes' },
        { name: 'Auth', description: 'User registration, login, and token management' },
        { name: 'Products', description: 'Product catalog management' },
        { name: 'Orders', description: 'Order creation and lifecycle management' },
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'JWT access token obtained from login or register',
            },
        },
        parameters: {
            IdempotencyKey: {
                name: 'X-Idempotency-Key',
                in: 'header',
                required: true,
                description: 'Unique key to ensure idempotent order creation (required for POST /api/orders)',
                schema: { type: 'string', minLength: 1 },
            },
            CorrelationId: {
                name: 'X-Correlation-Id',
                in: 'header',
                required: false,
                description: 'Optional correlation ID for request tracing',
                schema: { type: 'string' },
            },
            ProductId: {
                name: 'id',
                in: 'path',
                required: true,
                schema: { type: 'string', format: 'uuid' },
            },
            OrderId: {
                name: 'id',
                in: 'path',
                required: true,
                schema: { type: 'string', format: 'uuid' },
            },
            Page: {
                name: 'page',
                in: 'query',
                schema: { type: 'integer', minimum: 1, default: 1 },
            },
            Limit: {
                name: 'limit',
                in: 'query',
                schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 },
            },
        },
        schemas: {
            SuccessResponse: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: true },
                },
                required: ['success'],
            },
            PublicUser: {
                type: 'object',
                properties: {
                    id: { type: 'string', format: 'uuid' },
                    email: { type: 'string', format: 'email' },
                    createdAt: { type: 'string', format: 'date-time' },
                },
                required: ['id', 'email'],
            },
            AuthTokens: {
                type: 'object',
                properties: {
                    accessToken: { type: 'string' },
                    refreshToken: { type: 'string' },
                },
                required: ['accessToken', 'refreshToken'],
            },
            RegisterRequest: {
                type: 'object',
                properties: {
                    email: { type: 'string', format: 'email', maxLength: 255 },
                    password: {
                        type: 'string',
                        minLength: 8,
                        description: 'Must contain uppercase, lowercase, number, and special character',
                    },
                    confirmPassword: { type: 'string' },
                },
                required: ['email', 'password', 'confirmPassword'],
            },
            LoginRequest: {
                type: 'object',
                properties: {
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string' },
                },
                required: ['email', 'password'],
            },
            RefreshRequest: {
                type: 'object',
                properties: {
                    refreshToken: { type: 'string' },
                },
                required: ['refreshToken'],
            },
            LogoutRequest: {
                type: 'object',
                properties: {
                    refreshToken: { type: 'string' },
                },
            },
            AuthResponse: {
                allOf: [
                    { $ref: '#/components/schemas/SuccessResponse' },
                    {
                        type: 'object',
                        properties: {
                            user: { $ref: '#/components/schemas/PublicUser' },
                            accessToken: { type: 'string' },
                            refreshToken: { type: 'string' },
                        },
                        required: ['user', 'accessToken', 'refreshToken'],
                    },
                ],
            },
            RefreshResponse: {
                allOf: [
                    { $ref: '#/components/schemas/SuccessResponse' },
                    {
                        type: 'object',
                        properties: {
                            accessToken: { type: 'string' },
                        },
                        required: ['accessToken'],
                    },
                ],
            },
            MeResponse: {
                allOf: [
                    { $ref: '#/components/schemas/SuccessResponse' },
                    {
                        type: 'object',
                        properties: {
                            user: { $ref: '#/components/schemas/PublicUser' },
                        },
                        required: ['user'],
                    },
                ],
            },
            Product: {
                type: 'object',
                properties: {
                    id: { type: 'string', format: 'uuid' },
                    sku: { type: 'string', pattern: '^[A-Za-z0-9-]+$' },
                    name: { type: 'string', minLength: 3, maxLength: 200 },
                    price: { type: 'number', format: 'float', minimum: 0, exclusiveMinimum: true },
                    stockQuantity: { type: 'integer', minimum: 0 },
                    isDeleted: { type: 'boolean' },
                    createdAt: { type: 'string', format: 'date-time' },
                    updatedAt: { type: 'string', format: 'date-time' },
                },
                required: [
                    'id',
                    'sku',
                    'name',
                    'price',
                    'stockQuantity',
                    'isDeleted',
                    'createdAt',
                    'updatedAt',
                ],
            },
            CreateProductRequest: {
                type: 'object',
                properties: {
                    sku: { type: 'string', minLength: 1, maxLength: 50, pattern: '^[A-Za-z0-9-]+$' },
                    name: { type: 'string', minLength: 3, maxLength: 200 },
                    price: { type: 'number', minimum: 0, exclusiveMinimum: true },
                    stockQuantity: { type: 'integer', minimum: 0, default: 0 },
                },
                required: ['sku', 'name', 'price'],
            },
            UpdateProductRequest: {
                type: 'object',
                properties: {
                    price: { type: 'number', minimum: 0, exclusiveMinimum: true },
                    stockQuantity: { type: 'integer', minimum: 0 },
                },
                minProperties: 1,
            },
            PaginationMeta: {
                type: 'object',
                properties: {
                    page: { type: 'integer' },
                    limit: { type: 'integer' },
                    totalItems: { type: 'integer' },
                    totalPages: { type: 'integer' },
                    hasNext: { type: 'boolean' },
                    hasPrev: { type: 'boolean' },
                },
                required: ['page', 'limit', 'totalItems', 'totalPages', 'hasNext', 'hasPrev'],
            },
            ProductListResponse: {
                allOf: [
                    { $ref: '#/components/schemas/SuccessResponse' },
                    {
                        type: 'object',
                        properties: {
                            data: {
                                type: 'object',
                                properties: {
                                    items: {
                                        type: 'array',
                                        items: { $ref: '#/components/schemas/Product' },
                                    },
                                    pagination: { $ref: '#/components/schemas/PaginationMeta' },
                                },
                                required: ['items', 'pagination'],
                            },
                        },
                        required: ['data'],
                    },
                ],
            },
            ProductResponse: {
                allOf: [
                    { $ref: '#/components/schemas/SuccessResponse' },
                    {
                        type: 'object',
                        properties: {
                            data: { $ref: '#/components/schemas/Product' },
                        },
                        required: ['data'],
                    },
                ],
            },
            DeleteProductResponse: {
                allOf: [
                    { $ref: '#/components/schemas/SuccessResponse' },
                    {
                        type: 'object',
                        properties: {
                            message: { type: 'string', example: 'Product deleted successfully' },
                            data: {
                                type: 'object',
                                properties: {
                                    id: { type: 'string', format: 'uuid' },
                                    isDeleted: { type: 'boolean' },
                                },
                                required: ['id', 'isDeleted'],
                            },
                        },
                        required: ['message', 'data'],
                    },
                ],
            },
            OrderItem: {
                type: 'object',
                properties: {
                    productId: { type: 'string', format: 'uuid' },
                    quantity: { type: 'integer', minimum: 1 },
                    priceAtPurchase: { type: 'number', format: 'float' },
                },
                required: ['productId', 'quantity', 'priceAtPurchase'],
            },
            Order: {
                type: 'object',
                properties: {
                    id: { type: 'string', format: 'uuid' },
                    userId: { type: 'string', format: 'uuid' },
                    status: {
                        type: 'string',
                        enum: ['PENDING', 'COMPLETED', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'],
                    },
                    totalAmount: { type: 'number', format: 'float' },
                    items: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/OrderItem' },
                    },
                    createdAt: { type: 'string', format: 'date-time' },
                },
                required: ['id', 'userId', 'status', 'totalAmount', 'items', 'createdAt'],
            },
            OrderListItem: {
                type: 'object',
                properties: {
                    id: { type: 'string', format: 'uuid' },
                    status: {
                        type: 'string',
                        enum: ['PENDING', 'COMPLETED', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'],
                    },
                    totalAmount: { type: 'number', format: 'float' },
                    items: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/OrderItem' },
                    },
                    createdAt: { type: 'string', format: 'date-time' },
                },
                required: ['id', 'status', 'totalAmount', 'items', 'createdAt'],
            },
            CreateOrderRequest: {
                type: 'object',
                properties: {
                    items: {
                        type: 'array',
                        minItems: 1,
                        items: {
                            type: 'object',
                            properties: {
                                productId: { type: 'string', format: 'uuid' },
                                quantity: { type: 'integer', minimum: 1 },
                            },
                            required: ['productId', 'quantity'],
                        },
                    },
                },
                required: ['items'],
            },
            UpdateOrderStatusRequest: {
                type: 'object',
                properties: {
                    status: { type: 'string', enum: ['COMPLETED', 'CANCELLED'] },
                },
                required: ['status'],
            },
            OrderResponse: {
                allOf: [
                    { $ref: '#/components/schemas/SuccessResponse' },
                    {
                        type: 'object',
                        properties: {
                            data: { $ref: '#/components/schemas/Order' },
                        },
                        required: ['data'],
                    },
                ],
            },
            OrderListResponse: {
                allOf: [
                    { $ref: '#/components/schemas/SuccessResponse' },
                    {
                        type: 'object',
                        properties: {
                            data: {
                                type: 'object',
                                properties: {
                                    items: {
                                        type: 'array',
                                        items: { $ref: '#/components/schemas/OrderListItem' },
                                    },
                                    pagination: { $ref: '#/components/schemas/PaginationMeta' },
                                },
                                required: ['items', 'pagination'],
                            },
                        },
                        required: ['data'],
                    },
                ],
            },
            HealthResponse: {
                type: 'object',
                properties: {
                    success: { type: 'boolean' },
                    status: { type: 'string', enum: ['healthy', 'unhealthy'] },
                    timestamp: { type: 'string', format: 'date-time' },
                    service: { type: 'string' },
                    version: { type: 'string' },
                    checks: {
                        type: 'object',
                        properties: {
                            database: { type: 'string', enum: ['up', 'down'] },
                            rabbitmq: { type: 'string', enum: ['up', 'down'] },
                        },
                    },
                },
            },
            LiveResponse: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: true },
                    status: { type: 'string', example: 'alive' },
                    timestamp: { type: 'string', format: 'date-time' },
                },
            },
            ReadyResponse: {
                type: 'object',
                properties: {
                    success: { type: 'boolean' },
                    status: { type: 'string', enum: ['ready', 'not_ready'] },
                    timestamp: { type: 'string', format: 'date-time' },
                    checks: {
                        type: 'object',
                        properties: {
                            database: { type: 'string', enum: ['up', 'down'] },
                            rabbitmq: { type: 'string', enum: ['up', 'down'] },
                        },
                    },
                },
            },
            DomainError: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: false },
                    message: { type: 'string' },
                    error: {
                        type: 'object',
                        properties: {
                            code: { type: 'string' },
                            details: { type: 'object', additionalProperties: true },
                        },
                        required: ['code'],
                    },
                },
                required: ['success', 'message', 'error'],
            },
            ValidationError: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: false },
                    error: {
                        type: 'object',
                        properties: {
                            message: { type: 'string', example: 'Validation failed' },
                            code: { type: 'string', example: 'ValidationError' },
                            statusCode: { type: 'integer', example: 400 },
                            details: { type: 'object', additionalProperties: true },
                            correlationId: { type: 'string' },
                        },
                        required: ['message', 'code', 'statusCode'],
                    },
                },
                required: ['success', 'error'],
            },
            RateLimitError: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: false },
                    message: { type: 'string' },
                    error: {
                        type: 'object',
                        properties: {
                            code: { type: 'string', example: 'RATE_LIMIT_EXCEEDED' },
                            details: { type: 'object' },
                        },
                    },
                },
            },
        },
        responses: {
            Unauthorized: {
                description: 'Missing or invalid authentication token',
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/DomainError' },
                    },
                },
            },
            Forbidden: {
                description: 'Insufficient permissions',
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/DomainError' },
                    },
                },
            },
            NotFound: {
                description: 'Resource not found',
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/DomainError' },
                    },
                },
            },
            ValidationFailed: {
                description: 'Request validation failed',
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/ValidationError' },
                    },
                },
            },
            Conflict: {
                description: 'Resource conflict',
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/DomainError' },
                    },
                },
            },
            RateLimited: {
                description: 'Rate limit exceeded',
                content: {
                    'application/json': {
                        schema: { $ref: '#/components/schemas/RateLimitError' },
                    },
                },
            },
        },
    },
    paths: {
        '/health': {
            get: {
                tags: ['Health'],
                summary: 'Full health check',
                description: 'Checks database and RabbitMQ connectivity. Returns 503 when unhealthy.',
                operationId: 'getHealth',
                responses: {
                    '200': {
                        description: 'Service is healthy',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/HealthResponse' },
                            },
                        },
                    },
                    '503': {
                        description: 'Service is unhealthy',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/HealthResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/health/live': {
            get: {
                tags: ['Health'],
                summary: 'Liveness probe',
                description: 'Returns 200 if the process is running.',
                operationId: 'getLiveness',
                responses: {
                    '200': {
                        description: 'Process is alive',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/LiveResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/health/ready': {
            get: {
                tags: ['Health'],
                summary: 'Readiness probe',
                description: 'Returns 200 when database and RabbitMQ are reachable.',
                operationId: 'getReadiness',
                responses: {
                    '200': {
                        description: 'Service is ready',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ReadyResponse' },
                            },
                        },
                    },
                    '503': {
                        description: 'Service is not ready',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ReadyResponse' },
                            },
                        },
                    },
                },
            },
        },
        '/api/auth/register': {
            post: {
                tags: ['Auth'],
                summary: 'Register a new user',
                description: 'Rate limited to 10 requests per hour per IP.',
                operationId: 'register',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/RegisterRequest' },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'User registered successfully',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/AuthResponse' },
                            },
                        },
                    },
                    '400': { $ref: '#/components/responses/ValidationFailed' },
                    '409': {
                        description: 'Email already exists (AUTH_004)',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/DomainError' },
                            },
                        },
                    },
                    '429': { $ref: '#/components/responses/RateLimited' },
                },
            },
        },
        '/api/auth/login': {
            post: {
                tags: ['Auth'],
                summary: 'Login',
                description: 'Rate limited to 5 requests per minute per IP.',
                operationId: 'login',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/LoginRequest' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Login successful',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/AuthResponse' },
                            },
                        },
                    },
                    '400': { $ref: '#/components/responses/ValidationFailed' },
                    '401': {
                        description: 'Invalid credentials (AUTH_001)',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/DomainError' },
                            },
                        },
                    },
                    '429': { $ref: '#/components/responses/RateLimited' },
                },
            },
        },
        '/api/auth/refresh': {
            post: {
                tags: ['Auth'],
                summary: 'Refresh access token',
                description: 'Rate limited to 30 requests per minute per IP.',
                operationId: 'refreshToken',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/RefreshRequest' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'New access token issued',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/RefreshResponse' },
                            },
                        },
                    },
                    '400': { $ref: '#/components/responses/ValidationFailed' },
                    '401': {
                        description: 'Invalid or expired refresh token (AUTH_007)',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/DomainError' },
                            },
                        },
                    },
                    '429': { $ref: '#/components/responses/RateLimited' },
                },
            },
        },
        '/api/auth/logout': {
            post: {
                tags: ['Auth'],
                summary: 'Logout',
                description: 'Revokes the refresh token if provided.',
                operationId: 'logout',
                requestBody: {
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/LogoutRequest' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Logged out successfully',
                        content: {
                            'application/json': {
                                schema: {
                                    allOf: [
                                        { $ref: '#/components/schemas/SuccessResponse' },
                                        {
                                            type: 'object',
                                            properties: {
                                                message: { type: 'string', example: 'Logged out successfully' },
                                            },
                                            required: ['message'],
                                        },
                                    ],
                                },
                            },
                        },
                    },
                    '400': { $ref: '#/components/responses/ValidationFailed' },
                },
            },
        },
        '/api/auth/me': {
            get: {
                tags: ['Auth'],
                summary: 'Get current user',
                operationId: 'getCurrentUser',
                security: [{ bearerAuth: [] }],
                responses: {
                    '200': {
                        description: 'Current user profile',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/MeResponse' },
                            },
                        },
                    },
                    '401': { $ref: '#/components/responses/Unauthorized' },
                },
            },
        },
        '/api/products': {
            post: {
                tags: ['Products'],
                summary: 'Create a product',
                operationId: 'createProduct',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/CreateProductRequest' },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'Product created',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ProductResponse' },
                            },
                        },
                    },
                    '400': { $ref: '#/components/responses/ValidationFailed' },
                    '401': { $ref: '#/components/responses/Unauthorized' },
                    '409': {
                        description: 'Duplicate SKU (PROD_003)',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/DomainError' },
                            },
                        },
                    },
                },
            },
            get: {
                tags: ['Products'],
                summary: 'List products',
                description: 'Authentication is optional. Supports filtering, sorting, and pagination.',
                operationId: 'listProducts',
                parameters: [
                    { $ref: '#/components/parameters/Page' },
                    { $ref: '#/components/parameters/Limit' },
                    {
                        name: 'search',
                        in: 'query',
                        schema: { type: 'string' },
                        description: 'Search by product name or SKU',
                    },
                    {
                        name: 'minPrice',
                        in: 'query',
                        schema: { type: 'number', minimum: 0, exclusiveMinimum: true },
                    },
                    {
                        name: 'maxPrice',
                        in: 'query',
                        schema: { type: 'number', minimum: 0, exclusiveMinimum: true },
                    },
                    {
                        name: 'inStock',
                        in: 'query',
                        schema: { type: 'string', enum: ['true', 'false'] },
                    },
                    {
                        name: 'sortBy',
                        in: 'query',
                        schema: {
                            type: 'string',
                            enum: ['name', 'price', 'stockQuantity', 'createdAt'],
                            default: 'createdAt',
                        },
                    },
                    {
                        name: 'sortOrder',
                        in: 'query',
                        schema: { type: 'string', enum: ['asc', 'desc'], default: 'asc' },
                    },
                ],
                responses: {
                    '200': {
                        description: 'Paginated product list',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ProductListResponse' },
                            },
                        },
                    },
                    '400': { $ref: '#/components/responses/ValidationFailed' },
                },
            },
        },
        '/api/products/{id}': {
            get: {
                tags: ['Products'],
                summary: 'Get product by ID',
                operationId: 'getProductById',
                parameters: [{ $ref: '#/components/parameters/ProductId' }],
                responses: {
                    '200': {
                        description: 'Product details',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ProductResponse' },
                            },
                        },
                    },
                    '400': { $ref: '#/components/responses/ValidationFailed' },
                    '404': {
                        description: 'Product not found (PROD_001)',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/DomainError' },
                            },
                        },
                    },
                },
            },
            put: {
                tags: ['Products'],
                summary: 'Update a product',
                operationId: 'updateProduct',
                security: [{ bearerAuth: [] }],
                parameters: [{ $ref: '#/components/parameters/ProductId' }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/UpdateProductRequest' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Product updated',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/ProductResponse' },
                            },
                        },
                    },
                    '400': { $ref: '#/components/responses/ValidationFailed' },
                    '401': { $ref: '#/components/responses/Unauthorized' },
                    '404': { $ref: '#/components/responses/NotFound' },
                },
            },
            delete: {
                tags: ['Products'],
                summary: 'Soft-delete a product',
                operationId: 'deleteProduct',
                security: [{ bearerAuth: [] }],
                parameters: [{ $ref: '#/components/parameters/ProductId' }],
                responses: {
                    '200': {
                        description: 'Product soft-deleted',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/DeleteProductResponse' },
                            },
                        },
                    },
                    '401': { $ref: '#/components/responses/Unauthorized' },
                    '404': { $ref: '#/components/responses/NotFound' },
                },
            },
        },
        '/api/orders': {
            post: {
                tags: ['Orders'],
                summary: 'Create an order',
                description: 'Requires an idempotency key. Rate limited per user. Stock is reserved atomically.',
                operationId: 'createOrder',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { $ref: '#/components/parameters/IdempotencyKey' },
                    { $ref: '#/components/parameters/CorrelationId' },
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/CreateOrderRequest' },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'Order created',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/OrderResponse' },
                            },
                        },
                    },
                    '400': {
                        description: 'Validation error, insufficient stock (ORD_001), or missing idempotency key (ORD_008)',
                        content: {
                            'application/json': {
                                schema: {
                                    oneOf: [
                                        { $ref: '#/components/schemas/ValidationError' },
                                        { $ref: '#/components/schemas/DomainError' },
                                    ],
                                },
                            },
                        },
                    },
                    '401': { $ref: '#/components/responses/Unauthorized' },
                    '409': {
                        description: 'Stock conflict (ORD_006)',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/DomainError' },
                            },
                        },
                    },
                    '429': { $ref: '#/components/responses/RateLimited' },
                },
            },
            get: {
                tags: ['Orders'],
                summary: 'List orders for the authenticated user',
                operationId: 'listOrders',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { $ref: '#/components/parameters/Page' },
                    { $ref: '#/components/parameters/Limit' },
                    {
                        name: 'status',
                        in: 'query',
                        schema: { type: 'string', enum: ['PENDING', 'COMPLETED', 'CANCELLED'] },
                    },
                    {
                        name: 'startDate',
                        in: 'query',
                        schema: { type: 'string', format: 'date-time' },
                    },
                    {
                        name: 'endDate',
                        in: 'query',
                        schema: { type: 'string', format: 'date-time' },
                    },
                    {
                        name: 'minTotal',
                        in: 'query',
                        schema: { type: 'number', minimum: 0, exclusiveMinimum: true },
                    },
                    {
                        name: 'maxTotal',
                        in: 'query',
                        schema: { type: 'number', minimum: 0, exclusiveMinimum: true },
                    },
                ],
                responses: {
                    '200': {
                        description: 'Paginated order list',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/OrderListResponse' },
                            },
                        },
                    },
                    '400': { $ref: '#/components/responses/ValidationFailed' },
                    '401': { $ref: '#/components/responses/Unauthorized' },
                },
            },
        },
        '/api/orders/{id}': {
            get: {
                tags: ['Orders'],
                summary: 'Get order by ID',
                operationId: 'getOrderById',
                security: [{ bearerAuth: [] }],
                parameters: [{ $ref: '#/components/parameters/OrderId' }],
                responses: {
                    '200': {
                        description: 'Order details',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/OrderResponse' },
                            },
                        },
                    },
                    '400': { $ref: '#/components/responses/ValidationFailed' },
                    '401': { $ref: '#/components/responses/Unauthorized' },
                    '404': {
                        description: 'Order not found (ORD_003)',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/DomainError' },
                            },
                        },
                    },
                },
            },
        },
        '/api/orders/{id}/status': {
            patch: {
                tags: ['Orders'],
                summary: 'Update order status',
                description: 'Allowed transitions: PENDING → COMPLETED or CANCELLED.',
                operationId: 'updateOrderStatus',
                security: [{ bearerAuth: [] }],
                parameters: [{ $ref: '#/components/parameters/OrderId' }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/UpdateOrderStatusRequest' },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Order status updated',
                        content: {
                            'application/json': {
                                schema: { $ref: '#/components/schemas/OrderResponse' },
                            },
                        },
                    },
                    '400': {
                        description: 'Invalid status transition (ORD_004)',
                        content: {
                            'application/json': {
                                schema: {
                                    oneOf: [
                                        { $ref: '#/components/schemas/ValidationError' },
                                        { $ref: '#/components/schemas/DomainError' },
                                    ],
                                },
                            },
                        },
                    },
                    '401': { $ref: '#/components/responses/Unauthorized' },
                    '404': { $ref: '#/components/responses/NotFound' },
                },
            },
        },
    },
};
