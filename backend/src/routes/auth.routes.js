const express = require('express')
const authController = require("../controllers/auth.controller")
const authMiddleware = require("../middleware/auth.middleware")

const router = express.Router()

/* POST /api/auth/register */
router.post("/register",authController.userRegisterController)

/*POST /api/auth/login*/
router.post("/login",authController.userLoginController)

/* GET /api/auth/verify-email */
router.get("/verify-email", authController.verifyEmailController)

/* POST /api/auth/resend-verification */
router.post("/resend-verification", authController.resendVerificationEmailController)

/* POST /api/auth/logout */
router.post("/logout",authMiddleware.authMiddleware,authController.userLogoutController)

module.exports = router
