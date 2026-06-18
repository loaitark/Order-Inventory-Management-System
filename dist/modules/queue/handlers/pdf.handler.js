"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateInvoicePdf = generateInvoicePdf;
exports.generateOrderSummaryPdf = generateOrderSummaryPdf;
const logger_1 = require("../../../utils/logger");
function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
async function generateInvoicePdf(payload) {
    console.log(`📄 Generating PDF for order ${payload.orderId}`);
    console.log(`PDF content: ${JSON.stringify(payload.orderDetails ?? { orderId: payload.orderId })}`);
    await delay(1000);
    if (Math.random() < 0.1) {
        throw new Error('PDF generation failed');
    }
    (0, logger_1.logInfo)('Invoice PDF generated (mock)', {
        orderId: payload.orderId,
        userId: payload.userId,
    });
}
async function generateOrderSummaryPdf(payload) {
    console.log(`📄 Generating PDF for order ${payload.orderId}`);
    console.log(`PDF content: ${JSON.stringify({ orderId: payload.orderId, type: 'summary' })}`);
    await delay(1000);
    if (Math.random() < 0.1) {
        throw new Error('PDF generation failed');
    }
    (0, logger_1.logInfo)('Order summary PDF generated (mock)', {
        orderId: payload.orderId,
        userId: payload.userId,
    });
}
