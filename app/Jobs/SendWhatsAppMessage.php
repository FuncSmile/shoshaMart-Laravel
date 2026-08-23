<?php

namespace App\Jobs;

use App\Services\FonnteService;
use DateTimeInterface;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Redis;

class SendWhatsAppMessage implements ShouldQueue
{
    use Queueable;

    /**
     * Only genuine send failures count against the retry budget.
     *
     * Waiting for a throttle slot releases the job back onto the queue, and a
     * release counts as an attempt. A fixed $tries would therefore let a large
     * backlog exhaust the budget while a message was merely waiting its turn,
     * so expiry is time-based instead and $maxExceptions guards real failures.
     */
    public int $maxExceptions = 3;

    public int $backoff = 30;

    public function __construct(
        public string $target,
        public string $message
    ) {
        $this->onQueue(config('services.fonnte.queue'));
    }

    /**
     * Give a message half an hour to reach the front of the queue before it is
     * abandoned. At the default three second spacing that covers a backlog of
     * roughly six hundred messages.
     */
    public function retryUntil(): DateTimeInterface
    {
        return now()->addMinutes(30);
    }

    public function handle(FonnteService $fonnteService): void
    {
        $gap = max(1, (int) config('services.fonnte.throttle_seconds'));

        // Fonnte rejects messages sent back-to-back, so sends are spaced out
        // across every worker rather than fired as fast as the queue drains.
        //
        // block() is tied to the gap on purpose: it defaults to 3 seconds, so a
        // larger gap would otherwise time out before its own window ever opens
        // and every message would bounce through the queue instead of waiting.
        Redis::throttle('fonnte:send')
            ->allow(1)
            ->every($gap)
            ->block($gap)
            ->then(
                fn () => $fonnteService->sendMessage($this->target, $this->message),
                fn () => $this->release($gap),
            );
    }

    public function failed(?\Throwable $exception): void
    {
        Log::error("Fonnte notification to {$this->target} failed permanently: ".($exception?->getMessage() ?? 'unknown error'));
    }
}
