import { NextRequest, NextResponse } from 'next/server';
import { getTeamAccountsFromDB } from '@/lib/serverStore';

export async function POST(req: NextRequest) {
    try {
        const { pin, editorName, recaptchaToken } = await req.json();

        const cleanPin = String(pin || '').trim();
        if (!cleanPin) {
            return NextResponse.json(
                { success: false, error: 'PIN wajib diisi.' },
                { status: 400 }
            );
        }

        // 1. Verifikasi Google reCAPTCHA v3 di server
        const secretKey = process.env.RECAPTCHA_SECRET_KEY;
        if (!secretKey) {
            return NextResponse.json(
                { success: false, error: 'Konfigurasi RECAPTCHA_SECRET_KEY di server belum disetel.' },
                { status: 500 }
            );
        }

        if (!recaptchaToken) {
            return NextResponse.json(
                { success: false, error: 'Token reCAPTCHA tidak ditemukan. Silakan muat ulang halaman.' },
                { status: 400 }
            );
        }

        const params = new URLSearchParams({
            secret: secretKey,
            response: String(recaptchaToken)
        });

        const verifyRes = await fetch('https://www.google.com/recaptcha/api/siteverify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: params.toString(),
            cache: 'no-store'
        });

        const verifyData = await verifyRes.json();

        if (!verifyData.success) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Verifikasi reCAPTCHA gagal.',
                    codes: verifyData['error-codes'] || []
                },
                { status: 403 }
            );
        }

        // Pastikan action sesuai dan skor memenuhi ambang batas aman (0.5)
        if (verifyData.action && verifyData.action !== 'team_login') {
            return NextResponse.json(
                { success: false, error: 'Aksi reCAPTCHA tidak valid.' },
                { status: 403 }
            );
        }

        if (typeof verifyData.score === 'number' && verifyData.score < 0.5) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Aktivitas terdeteksi mencurigakan oleh reCAPTCHA. Coba lagi beberapa saat.'
                },
                { status: 403 }
            );
        }

        // 2. Validasi PIN terhadap database MySQL (team_accounts)
        const teams = await getTeamAccountsFromDB();
        const matchedTeam = teams.find((t) => String(t.pin).trim() === cleanPin) || null;

        if (!matchedTeam) {
            return NextResponse.json(
                { success: false, error: 'PIN salah atau tidak terdaftar.' },
                { status: 401 }
            );
        }

        // Kembalikan profil tim TANPA menyertakan field pin ke client
        const safeTeam = {
            id: matchedTeam.id,
            name: matchedTeam.name,
            badgeColor: matchedTeam.badgeColor || 'emerald',
            role: matchedTeam.role || 'editor'
        };

        return NextResponse.json({
            success: true,
            team: safeTeam,
            editorName: editorName ? String(editorName).trim() : safeTeam.name,
            score: verifyData.score
        });
    } catch (err: any) {
        console.error('verify-pin error:', err);
        return NextResponse.json(
            { success: false, error: 'Terjadi kesalahan server saat verifikasi.' },
            { status: 500 }
        );
    }
}