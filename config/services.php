<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'fonnte' => [
        'token' => env('FONNTE_TOKEN'),
        'group_id' => env('FONNTE_GROUP_ID'),

        // Minimum gap between two outgoing WhatsApp messages. Fonnte rejects
        // bursts, so the queue paces itself instead of sending back-to-back.
        'throttle_seconds' => (int) env('FONNTE_THROTTLE_SECONDS', 3),

        // Queue that WhatsApp notifications are dispatched onto. Kept separate
        // from 'default' so a throttled backlog never blocks other jobs.
        'queue' => env('FONNTE_QUEUE', 'whatsapp'),
    ],

    'cloudinary' => [
        'url' => env('CLOUDINARY_URL'),
        'upload_preset' => env('CLOUDINARY_UPLOAD_PRESET', 'ml_default'),
    ],

    'vercel_blob' => [
        'token' => env('BLOB_READ_WRITE_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
