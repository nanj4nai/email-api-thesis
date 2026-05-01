import express from "express";
import mysql from "mysql2/promise";
import nodemailer from "nodemailer";
import crypto from "crypto";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors());

// DB
const db = await mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME
});

// Email
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

app.post("/send-reset", async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.send("Invalid email");
        }

        if (!email || !email.includes("@")) {
            return res.json({ success: false, message: "Invalid email" });
        }
        const [rows] = await db.execute(
            "SELECT id FROM users WHERE email=? LIMIT 1",
            [email]
        );

        if (rows.length > 0) {
            const token = crypto.randomBytes(32).toString("hex");
            const expiry = new Date(Date.now() + 3600000);

            await db.execute(
                "UPDATE users SET reset_token=?, token_expiry=? WHERE email=?",
                [token, expiry, email]
            );

            const resetLink = `https://pct-ats.talk4fun.net/reset_password.php?token=${token}`;

            await transporter.sendMail({
                from: `"Thesis System" <${process.env.EMAIL_USER}>`,
                to: email,
                subject: "Password Reset",
                html: `
                <div style="font-family:Arial;padding:20px">
                    <h2>Password Reset Request</h2>
                    <p>Click the button below to reset your password:</p>

                    <a href="${resetLink}" 
                    style="display:inline-block;padding:10px 20px;background:#16a34a;color:white;text-decoration:none;border-radius:5px;">
                    Reset Password
                    </a>

                    <p style="margin-top:20px;font-size:12px;color:gray;">
                    This link expires in 1 hour.
                    </p>
                </div>
                `
            });
        }

        res.json({
            success: true,
            message: "If an account exists, a reset link has been sent."
        });

    } catch (err) {
        console.error("ERROR:", err.message);
        res.status(500).send("Server error");
    }
});

app.listen(process.env.PORT || 3000, () => {
    console.log("Server running");
});