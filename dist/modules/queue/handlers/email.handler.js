"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendOrderConfirmationEmail = sendOrderConfirmationEmail;
exports.sendOrderCompletionEmail = sendOrderCompletionEmail;
exports.sendOrderCancellationEmail = sendOrderCancellationEmail;
const logger_1 = require("../../../utils/logger");
function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
async function sendOrderConfirmationEmail(payload) {
    const subject = `Order Confirmation - ${payload.orderId}`;
    const body = `Thank you for your order!\n\nOrder ID: ${payload.orderId}\nDetails: ${JSON.stringify(payload.orderDetails ?? {})}`;
    console.log(`📧 Sending email to ${payload.email}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body: ${body}`);
    await delay(500);
    if (Math.random() < 0.1) {
        throw new Error('Email service unavailable');
    }
    (0, logger_1.logInfo)('Order confirmation email sent (mock)', {
        orderId: payload.orderId,
        userId: payload.userId,
        email: payload.email,
    });
}
async function sendOrderCompletionEmail(payload) {
    const subject = `Order Completed - ${payload.orderId}`;
    const body = `Your order ${payload.orderId} has been completed. Thank you for shopping with us!`;
    console.log(`📧 Sending email to ${payload.email}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body: ${body}`);
    await delay(500);
    if (Math.random() < 0.1) {
        throw new Error('Email service unavailable');
    }
    (0, logger_1.logInfo)('Order completion email sent (mock)', {
        orderId: payload.orderId,
        userId: payload.userId,
        email: payload.email,
    });
}
async function sendOrderCancellationEmail(payload) {
    const subject = `Order Cancelled - ${payload.orderId}`;
    const body = `Your order ${payload.orderId} has been cancelled. If you have questions, please contact support.`;
    console.log(`📧 Sending email to ${payload.email}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body: ${body}`);
    await delay(500);
    if (Math.random() < 0.1) {
        throw new Error('Email service unavailable');
    }
    (0, logger_1.logInfo)('Order cancellation email sent (mock)', {
        orderId: payload.orderId,
        userId: payload.userId,
        email: payload.email,
    });
}
