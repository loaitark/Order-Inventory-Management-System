"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PdfJobType = exports.EmailJobType = exports.OrderJobType = void 0;
var OrderJobType;
(function (OrderJobType) {
    OrderJobType["ORDER_CREATED"] = "ORDER_CREATED";
    OrderJobType["ORDER_COMPLETED"] = "ORDER_COMPLETED";
    OrderJobType["ORDER_CANCELLED"] = "ORDER_CANCELLED";
})(OrderJobType || (exports.OrderJobType = OrderJobType = {}));
var EmailJobType;
(function (EmailJobType) {
    EmailJobType["ORDER_CONFIRMATION"] = "ORDER_CONFIRMATION";
    EmailJobType["ORDER_COMPLETED"] = "ORDER_COMPLETED";
    EmailJobType["ORDER_CANCELLED"] = "ORDER_CANCELLED";
})(EmailJobType || (exports.EmailJobType = EmailJobType = {}));
var PdfJobType;
(function (PdfJobType) {
    PdfJobType["INVOICE_GENERATION"] = "INVOICE_GENERATION";
    PdfJobType["ORDER_SUMMARY"] = "ORDER_SUMMARY";
})(PdfJobType || (exports.PdfJobType = PdfJobType = {}));
