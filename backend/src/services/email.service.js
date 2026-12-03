
require("dotenv").config();
const axios = require("axios");

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

// Send email
const sendEmail = async (to, subject, text, html) => {
  try {
    if (!process.env.BREVO_API_KEY) {
      throw new Error("BREVO_API_KEY is not configured");
    }
    if (!process.env.EMAIL_FROM) {
      throw new Error("EMAIL_FROM is not configured");
    }

    const response = await axios.post("https://api.brevo.com/v3/smtp/email", {
      sender: {
        name: "Backend Ledger",
        email: process.env.EMAIL_FROM,
      },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }, {
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json",
      },
    });

    console.log("EMAIL SENT SUCCESSFULLY");
    console.log("Message ID:", response.data.messageId);

    return response.data;
  } catch (error) {
    console.error(
      "EMAIL SEND ERROR:",
      error.response?.data || error.message
    );
    throw error;
  }
};

async function sendVerificationEmail(userEmail, verificationUrl) {
  const subject = "Verify your Backend Ledger email";
  const text = `Welcome to Backend Ledger.\n\nVerify your email address by opening this link:\n${verificationUrl}\n\nIf you did not create this account, you can ignore this email.`;
  const html = `
    <p>Welcome to Backend Ledger.</p>
    <p>Verify your email address by clicking the link below:</p>
    <p><a href="${verificationUrl}">Verify email address</a></p>
    <p>If you did not create this account, you can ignore this email.</p>
  `;

  return sendEmail(userEmail, subject, text, html);
}

// Successful transaction email
async function sendTransactionEmail(userEmail, name, amount, toAccount) {
  const safeName = escapeHtml(name);
  const safeToAccount = escapeHtml(toAccount);
  const subject = "Transaction Successful!";
  const text = `Hello ${name},

Your transaction of $${amount} to account ${toAccount} was successful.

Best regards,
The Backend Ledger Team`;

  const html = `
    <p>Hello ${safeName},</p>
    <p>Your transaction of $${amount} to account ${safeToAccount} was successful.</p>
    <p>Best regards,<br>The Backend Ledger Team</p>
  `;

  return sendEmail(userEmail, subject, text, html);
}

// Failed transaction email
async function sendTransactionFailureEmail(userEmail, name, amount, toAccount) {
  const safeName = escapeHtml(name);
  const safeToAccount = escapeHtml(toAccount);
  const subject = "Transaction Failed!";
  const text = `Hello ${name},

Your transaction of $${amount} to account ${toAccount} has failed.
Please try again.

Best regards,
The Backend Ledger Team`;

  const html = `
    <p>Hello ${safeName},</p>
    <p>Your transaction of $${amount} to account ${safeToAccount} has failed.
    Please try again.</p>
    <p>Best regards,<br>The Backend Ledger Team</p>
  `;

  return sendEmail(userEmail, subject, text, html);
}

module.exports = {
  sendVerificationEmail,
  sendTransactionEmail,
  sendTransactionFailureEmail,
};
