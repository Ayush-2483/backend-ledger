const userModel =require("../models/user.model")
const jwt = require('jsonwebtoken')
const emailService = require("../services/email.service")
const tokenBlacklistModel = require("../models/blacklist.model")
const crypto = require("crypto")

const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function createVerificationToken() {
    const token = crypto.randomBytes(32).toString("hex");
    return {
        token,
        tokenHash: crypto.createHash("sha256").update(token).digest("hex"),
        expiresAt: new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS)
    };
}

function createVerificationUrl(token) {
    const appUrl = (process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`)
        .replace(/\/+$/, "");
    return `${appUrl}/api/auth/verify-email?token=${encodeURIComponent(token)}`;
}

/** 
* - user register controller 
* - POST /api/auth/register
*/
async function userRegisterController(req, res) {
    const { email, password, name } = req.body;
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

    const isExists = await userModel.findOne({
        email: normalizedEmail
    });

    if (isExists) {
        return res.status(422).json({
            message: "User Already Exist with email.",
            status: "failed",
            code: "EMAIL_ALREADY_REGISTERED"
        });
    }

    const verification = createVerificationToken();
    const user = await userModel.create({
        email: normalizedEmail,
        password,
        name,
        emailVerificationTokenHash: verification.tokenHash,
        emailVerificationTokenExpiresAt: verification.expiresAt
    });

    try {
        await emailService.sendVerificationEmail(
            user.email,
            createVerificationUrl(verification.token)
        );
    } catch (error) {
        console.error("Could not send verification email:", error.message);
        return res.status(502).json({
            message: "Your account was created, but the verification email could not be sent. Please request another email.",
            code: "VERIFICATION_EMAIL_FAILED"
        });
    }

    return res.status(201).json({
        message: "Account created. Check your email for a verification link before logging in.",
        code: "VERIFICATION_EMAIL_SENT"
    });
}

/** 
* - user login controller 
* - POST /api/auth/login
*/
async function userLoginController(req,res){
    const{email,password} = req.body
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    
    const user = await userModel.findOne({ email: normalizedEmail }).select("+password +systemUser")

    if(!user){
        return res.status(401).json({
            message:"Email or password is INVALID"
        })
    }
   const isValidPassword= await user.comparePassword(password)

   if(!isValidPassword){
    return res.status(401).json({
            message:"Email or password is INVALID"
        })
    }

        if (!user.emailVerified) {
            return res.status(403).json({
                message: "Please verify your email before logging in. You can request a new verification email.",
                code: "EMAIL_NOT_VERIFIED"
            });
        }

    const token = jwt.sign({userId:user._id},process.env.JWT_SECRET,{
    expiresIn:"3d" })

    res.cookie("token",token)

    res.status(200).json({
    user : {
        _id:user._id,
        email:user.email,
        name:user.name,
        systemUser:user.systemUser
    },
    token
})

    
}

async function verifyEmailController(req, res) {
    const { token } = req.query;
    if (typeof token !== "string" || !token) {
        return res.status(400).send("Verification link is invalid or expired. Request a new verification email.");
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const result = await userModel.updateOne(
        {
            emailVerificationTokenHash: tokenHash,
            emailVerificationTokenExpiresAt: { $gt: new Date() },
            emailVerified: false
        },
        {
            $set: { emailVerified: true },
            $unset: {
                emailVerificationTokenHash: "",
                emailVerificationTokenExpiresAt: ""
            }
        }
    );

    if (result.modifiedCount !== 1) {
        return res.status(400).send("Verification link is invalid or expired. Request a new verification email.");
    }

    return res.status(200).send("Email verified successfully. You can now return to Backend Ledger and log in.");
}

async function resendVerificationEmailController(req, res) {
    const { email } = req.body;
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!normalizedEmail) {
        return res.status(400).json({ message: "Email is required." });
    }

    const user = await userModel.findOne({
        email: normalizedEmail,
        emailVerified: { $ne: true }
    }).select("+emailVerificationTokenHash +emailVerificationTokenExpiresAt");

    if (user) {
        const verification = createVerificationToken();
        user.emailVerificationTokenHash = verification.tokenHash;
        user.emailVerificationTokenExpiresAt = verification.expiresAt;
        await user.save();

        try {
            await emailService.sendVerificationEmail(
                user.email,
                createVerificationUrl(verification.token)
            );
        } catch (error) {
            console.error("Could not resend verification email:", error.message);
            return res.status(502).json({
                message: "Could not send the verification email. Check the email service configuration and try again.",
                code: "VERIFICATION_EMAIL_FAILED"
            });
        }
    }

    return res.status(200).json({
        message: "If an unverified account exists for that email, a verification link has been sent."
    });
}

async function userLogoutController(req, res) {
    const expiresAt = new Date(req.decodedToken.exp * 1000);

    await tokenBlacklistModel.updateOne(
        { token: req.token },
        { token: req.token, expiresAt },
        { upsert: true }
    );

    res.clearCookie("token");
    return res.status(200).json({ message: "Logout successful" });
}

module.exports = {
    userRegisterController,
    userLoginController,
    verifyEmailController,
    resendVerificationEmailController,
    userLogoutController
}