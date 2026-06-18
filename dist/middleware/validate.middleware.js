"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validate = validate;
const errors_1 = require("../utils/errors");
function validate(schema, property = 'body') {
    return (req, _res, next) => {
        const result = schema.safeParse(req[property]);
        if (!result.success) {
            next(new errors_1.ValidationError('Validation failed', result.error.flatten().fieldErrors));
            return;
        }
        if (property === 'body') {
            req.body = result.data;
        }
        else if (property === 'query') {
            req.validatedQuery = result.data;
        }
        else {
            req.validatedParams = result.data;
        }
        next();
    };
}
