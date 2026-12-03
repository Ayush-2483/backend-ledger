
require("dotenv").config();
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp-relay.brevo.com",
  port: Number(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Check SMTP connection
transporter.verify()
  .then(() => {
    console.log("SMTP connection successful. Ready to send emails.");
  })
  .catch((error) => {
    console.error("SMTP CONNECTION FAILED:", error.code, error.message);
  });

// Send email
const sendEmail = async (to, subject, text, html) => {
  try {
    const info = await transporter.sendMail({
      from: `"Backend Ledger" <${process.env.EMAIL_FROM}>`,
      to,
      subject,
      text,
      html,
    });

    console.log("EMAIL SENT SUCCESSFULLY");
    console.log("Message ID:", info.messageId);
    console.log("Accepted:", info.accepted);
    console.log("Rejected:", info.rejected);

    return info;
  } catch (error) {
    console.error("EMAIL SEND ERROR:", error.code);
    console.error("Response:", error.response);
    console.error("Message:", error.message);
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
  const subject = "Transaction Successful!";
  const text = `Hello ${name},

Your transaction of $${amount} to account ${toAccount} was successful.

Best regards,
The Backend Ledger Team`;

  const html = `
    <p>Hello ${name},</p>
    <p>Your transaction of $${amount} to account ${toAccount} was successful.</p>
    <p>Best regards,<br>The Backend Ledger Team</p>
  `;

  return sendEmail(userEmail, subject, text, html);
}

// Failed transaction email
async function sendTransactionFailureEmail(userEmail, name, amount, toAccount) {
  const subject = "Transaction Failed!";
  const text = `Hello ${name},

Your transaction of $${amount} to account ${toAccount} has failed.
Please try again.

Best regards,
The Backend Ledger Team`;

  const html = `
    <p>Hello ${name},</p>
    <p>Your transaction of $${amount} to account ${toAccount} has failed.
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
