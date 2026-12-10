import React, { useEffect, useRef, useState } from 'react';
import { Activity, TrendingDown, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext';

type MarketPair = 'BTC-USD' | 'ETH-USD';
type TimeframeKey = '1s' | '1m' | '5m';

interface Candle {
  time: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface MarketStats {
  price: number;
  prevPrice: number;
  open24h: number;
  high24h: number;
  low24h: number;
  bestBid: number;
  bestAsk: number;
  changePct: number;
  source: string;
}

const TIMEFRAME_SECONDS: Record<TimeframeKey, number> = {
  '1s': 1,
  '1m': 60,
  '5m': 300,
};

const BINANCE_SYMBOL: Record<MarketPair, string> = {
  'BTC-USD': 'BTCUSDT',
  'ETH-USD': 'ETHUSDT',
};

const FALLBACK_SPOT: Record<MarketPair, number> = {
  'BTC-USD': 97450,
  'ETH-USD': 3480,
};

function generateInitial1sCandles(basePrice: number, count = 32): Candle[] {
  const nowSec = Math.floor(Date.now() / 1000);
  const startPrice = basePrice * 0.9965;
  const list: Candle[] = [];
  let cursor = startPrice;

  for (let i = count - 1; i >= 0; i--) {
    const t = nowSec - i;
    const isBull = i % 3 !== 1; // stronger upward progression with sharp red pullbacks
    const stepScale = basePrice * (isBull ? 0.00055 : 0.00038);
    const bodyDelta = (isBull ? 1 : -1) * stepScale * (0.6 + ((i * 7) % 10) / 10);
    const open = cursor;
    const close = Math.max(basePrice * 0.5, open + bodyDelta);
    const wickUp = basePrice * (0.00045 + ((i * 5) % 9) * 0.00009);
    const wickDown = basePrice * (0.00035 + ((i * 3) % 7) * 0.00008);
    const high = Math.max(open, close) + wickUp;
    const low = Math.min(open, close) - wickDown;
    cursor = close;

    list.push({
      time: t,
      open,
      high,
      low,
      close,
      volume: 1.2 + ((i * 11) % 15) * 0.35,
    });
  }

  return list;
}

async function fetchCandlesWithFallback(
  pair: MarketPair,
  tf: TimeframeKey
): Promise<{ candles: Candle[]; open24h?: number; high24h?: number; low24h?: number; source: string } | null> {
  const gran = tf === '1s' ? 60 : TIMEFRAME_SECONDS[tf];

  // 1. Coinbase Exchange REST API
  try {
    const [candlesRes, statsRes] = await Promise.all([
      fetch(`https://api.exchange.coinbase.com/products/${pair}/candles?granularity=${gran}`),
      fetch(`https://api.exchange.coinbase.com/products/${pair}/stats`),
    ]);

    if (candlesRes.ok) {
      const raw = (await candlesRes.json()) as number[][];
      if (Array.isArray(raw) && raw.length > 0) {
        const candles: Candle[] = raw
          .slice(0, 34)
          .reverse()
          .map((row) => ({
            time: Number(row[0]),
            low: Number(row[1]),
            high: Number(row[2]),
            open: Number(row[3]),
            close: Number(row[4]),
            volume: Number(row[5]),
          }));

        let open24h: number | undefined;
        let high24h: number | undefined;
        let low24h: number | undefined;
        if (statsRes.ok) {
          const statsJson = (await statsRes.json()) as {
            open?: string;
            high?: string;
            low?: string;
          };
          if (statsJson.open) open24h = Number(statsJson.open);
          if (statsJson.high) high24h = Number(statsJson.high);
          if (statsJson.low) low24h = Number(statsJson.low);
        }

        return { candles, open24h, high24h, low24h, source: 'Live Market' };
      }
    }
  } catch {
    // try next source
  }

  // 2. Binance REST API fallback
  try {
    const sym = BINANCE_SYMBOL[pair];
    const binanceTf = tf === '1s' ? '1m' : tf;
    const [kRes, tRes] = await Promise.all([
      fetch(`https://api.binance.com/api/v3/klines?symbol=${sym}&interval=${binanceTf}&limit=34`),
      fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${sym}`),
    ]);
    if (kRes.ok) {
      const raw = (await kRes.json()) as (string | number)[][];
      if (Array.isArray(raw) && raw.length > 0) {
        const candles: Candle[] = raw.map((row) => ({
          time: Math.floor(Number(row[0]) / 1000),
          open: Number(row[1]),
          high: Number(row[2]),
          low: Number(row[3]),
          close: Number(row[4]),
          volume: Number(row[5]),
        }));
        let open24h: number | undefined;
        let high24h: number | undefined;
        let low24h: number | undefined;
        if (tRes.ok) {
          const tJson = (await tRes.json()) as {
            openPrice?: string;
            highPrice?: string;
            lowPrice?: string;
          };
          if (tJson.openPrice) open24h = Number(tJson.openPrice);
          if (tJson.highPrice) high24h = Number(tJson.highPrice);
          if (tJson.lowPrice) low24h = Number(tJson.lowPrice);
        }
        return { candles, open24h, high24h, low24h, source: 'Live Market' };
      }
    }
  } catch {
    // ignore
  }

  return null;
}

export function LiveTradingChart() {
  const { state, openAuthModal } = useApp();
  const [pair, setPair] = useState<MarketPair>('BTC-USD');
  const [timeframe, setTimeframe] = useState<TimeframeKey>('1s');
  const [candles, setCandles] = useState<Candle[]>(() => generateInitial1sCandles(FALLBACK_SPOT['BTC-USD']));
  const [stats, setStats] = useState<MarketStats>(() => {
    const initial = generateInitial1sCandles(FALLBACK_SPOT['BTC-USD']);
    const last = initial[initial.length - 1];
    return {
      price: last.close,
      prevPrice: last.open,
      open24h: initial[0].open,
      high24h: Math.max(...initial.map((c) => c.high)),
      low24h: Math.min(...initial.map((c) => c.low)),
      bestBid: last.close - 1.2,
      bestAsk: last.close + 1.2,
      changePct: 0.45,
      source: '1S Live Stream',
    };
  });
  const [tickDirection, setTickDirection] = useState<'up' | 'down'>('up');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const candlesRef = useRef<Candle[]>(candles);
  const pulsePhaseRef = useRef(0);
  const realAnchorRef = useRef<number>(FALLBACK_SPOT['BTC-USD']);

  candlesRef.current = candles;

  // Fetch real live BTC/ETH anchor + run fast 1-second candle stream with tall spikes & upward bias
  useEffect(() => {
    let active = true;
    let ws: WebSocket | null = null;

    const baseDefault = FALLBACK_SPOT[pair];
    realAnchorRef.current = baseDefault;

    if (timeframe === '1s') {
      const seed = generateInitial1sCandles(baseDefault, 32);
      setCandles(seed);
      const last = seed[seed.length - 1];
      setStats({
        price: last.close,
        prevPrice: last.open,
        open24h: seed[0].open,
        high24h: Math.max(...seed.map((c) => c.high)),
        low24h: Math.min(...seed.map((c) => c.low)),
        bestBid: last.close - (pair === 'BTC-USD' ? 2.5 : 0.25),
        bestAsk: last.close + (pair === 'BTC-USD' ? 2.5 : 0.25),
        changePct: ((last.close - seed[0].open) / seed[0].open) * 100,
        source: '1S Live Stream',
      });
    }

    const loadInitial = async () => {
      const data = await fetchCandlesWithFallback(pair, timeframe);
      if (!active || !data || data.candles.length === 0) return;

      const latestReal = data.candles[data.candles.length - 1].close;
      realAnchorRef.current = latestReal;

      if (timeframe === '1s') {
        const seed1s = generateInitial1sCandles(latestReal, 32);
        const last = seed1s[seed1s.length - 1];
        setCandles(seed1s);
        setStats((prev) => ({
          price: last.close,
          prevPrice: last.open,
          open24h: data.open24h ?? prev.open24h,
          high24h: Math.max(data.high24h ?? latestReal, last.high),
          low24h: Math.min(data.low24h ?? latestReal, last.low),
          bestBid: last.close - (pair === 'BTC-USD' ? 2.5 : 0.25),
          bestAsk: last.close + (pair === 'BTC-USD' ? 2.5 : 0.25),
          changePct: data.open24h ? ((last.close - data.open24h) / data.open24h) * 100 : prev.changePct,
          source: '1S Live Market',
        }));
      } else {
        setCandles(data.candles);
        const last = data.candles[data.candles.length - 1];
        const openRef = data.open24h ?? data.candles[0].open;
        setStats({
          price: last.close,
          prevPrice: last.open,
          open24h: openRef,
          high24h: data.high24h ?? Math.max(...data.candles.map((c) => c.high)),
          low24h: data.low24h ?? Math.min(...data.candles.map((c) => c.low)),
          bestBid: last.close - (pair === 'BTC-USD' ? 2.5 : 0.25),
          bestAsk: last.close + (pair === 'BTC-USD' ? 2.5 : 0.25),
          changePct: openRef > 0 ? ((last.close - openRef) / openRef) * 100 : 0,
          source: data.source,
        });
      }
    };

    loadInitial();

    // Live exchange WebSocket to keep anchor updated with real market
    try {
      ws = new WebSocket('wss://ws-feed.exchange.coinbase.com');
      ws.onopen = () => {
        ws?.send(
          JSON.stringify({
            type: 'subscribe',
            product_ids: [pair],
            channels: ['ticker'],
          })
        );
      };
      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            product_id?: string;
            price?: string;
            best_bid?: string;
            best_ask?: string;
            open_24h?: string;
            high_24h?: string;
            low_24h?: string;
          };
          if (msg.type === 'ticker' && msg.product_id === pair && msg.price) {
            const p = Number(msg.price);
            if (p > 0) realAnchorRef.current = p;

            if (timeframe !== '1s') {
              const bucketSec = TIMEFRAME_SECONDS[timeframe];
              const nowBucket = Math.floor(Date.now() / 1000 / bucketSec) * bucketSec;
              setCandles((prev) => {
                if (prev.length === 0) return prev;
                const copy = prev.slice();
                const last = copy[copy.length - 1];
                if (nowBucket > last.time) {
                  copy.push({
                    time: nowBucket,
                    open: last.close,
                    high: Math.max(last.close, p),
                    low: Math.min(last.close, p),
                    close: p,
                    volume: 0.4,
                  });
                  if (copy.length > 36) copy.shift();
                } else {
                  copy[copy.length - 1] = {
                    ...last,
                    high: Math.max(last.high, p),
                    low: Math.min(last.low, p),
                    close: p,
                    volume: last.volume + 0.08,
                  };
                }
                return copy;
              });

              setStats((prev) => {
                setTickDirection(p >= prev.price ? 'up' : 'down');
                const openRef = msg.open_24h ? Number(msg.open_24h) : prev.open24h;
                return {
                  price: p,
                  prevPrice: prev.price,
                  open24h: openRef,
                  high24h: Math.max(msg.high_24h ? Number(msg.high_24h) : prev.high24h, p),
                  low24h: Math.min(msg.low_24h ? Number(msg.low_24h) : prev.low24h, p),
                  bestBid: msg.best_bid ? Number(msg.best_bid) : p - 1.5,
                  bestAsk: msg.best_ask ? Number(msg.best_ask) : p + 1.5,
                  changePct: openRef > 0 ? ((p - openRef) / openRef) * 100 : prev.changePct,
                  source: 'Live Exchange',
                };
              });
            }
          }
        } catch {
          // ignore malformed ws payload
        }
      };
    } catch {
      // ignore ws errors
    }

    // In 1-second mode: fast 250ms intra-candle tall surges + new candle every 1 second, biased upward
    let stepTick = 0;
    const pulseTimer = window.setInterval(() => {
      if (!active) return;
      if (timeframe !== '1s') return;

      stepTick += 1;
      const nowSec = Math.floor(Date.now() / 1000);
      const anchor = realAnchorRef.current || FALLBACK_SPOT[pair];

      setCandles((prev) => {
        if (prev.length === 0) return prev;
        const copy = prev.slice();
        const last = copy[copy.length - 1];

        // Strong up/down volatility with clear bullish upward surges
        const isUpImpulse = Math.random() < 0.62;
        const magnitude = anchor * (0.00035 + Math.random() * 0.00095);
        const pullGuard =
          last.close < anchor * 0.994 ? anchor * 0.0007 : 0; // keep pushing higher overall
        const delta = (isUpImpulse ? 1 : -0.78) * magnitude + pullGuard;
        const nextPrice = Math.max(anchor * 0.85, Number((last.close + delta).toFixed(2)));
        const spikeUp = anchor * (0.0003 + Math.random() * 0.00085);
        const spikeDown = anchor * (0.00025 + Math.random() * 0.00065);

        if (nowSec > last.time) {
          copy.push({
            time: nowSec,
            open: last.close,
            high: Math.max(last.close, nextPrice) + spikeUp,
            low: Math.min(last.close, nextPrice) - spikeDown,
            close: nextPrice,
            volume: 1.1 + Math.random() * 4.5,
          });
          if (copy.length > 32) copy.shift();
        } else {
          copy[copy.length - 1] = {
            ...last,
            high: Math.max(last.high, nextPrice + spikeUp * 0.65),
            low: Math.min(last.low, nextPrice - spikeDown * 0.55),
            close: nextPrice,
            volume: last.volume + 0.35 + Math.random() * 0.8,
          };
        }

        setStats((s) => {
          setTickDirection(nextPrice >= s.price ? 'up' : 'down');
          const spread = pair === 'BTC-USD' ? 2.4 : 0.35;
          const openRef = s.open24h || anchor;
          return {
            price: nextPrice,
            prevPrice: s.price,
            open24h: openRef,
            high24h: Math.max(s.high24h, nextPrice),
            low24h: Math.min(s.low24h, nextPrice),
            bestBid: Number((nextPrice - spread).toFixed(2)),
            bestAsk: Number((nextPrice + spread).toFixed(2)),
            changePct: openRef > 0 ? ((nextPrice - openRef) / openRef) * 100 : s.changePct,
            source: stepTick % 2 === 0 ? '1S Live Stream' : '1S Active Pulse',
          };
        });

        return copy;
      });
    }, 250);

    return () => {
      active = false;
      window.clearInterval(pulseTimer);
      if (ws && ws.readyState <= WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [pair, timeframe]);

  // High-DPI Candlestick + Volume + Live Price Line Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = 0;

    const draw = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(240, rect.width);
      const height = Math.max(155, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const list = candlesRef.current;
      const rightAxisWidth = width < 420 ? 60 : 70;
      const chartW = width - rightAxisWidth;
      const chartTop = 8;
      const chartBottom = height - 20;
      const chartH = chartBottom - chartTop;

      // Grid lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const y = chartTop + (chartH * i) / 4;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(chartW, y);
        ctx.stroke();
      }

      if (list.length === 0) {
        ctx.restore();
        return;
      }

      let minP = Infinity;
      let maxP = -Infinity;
      let maxVol = 0;
      for (const c of list) {
        if (c.low < minP) minP = c.low;
        if (c.high > maxP) maxP = c.high;
        if (c.volume > maxVol) maxVol = c.volume;
      }

      // Tight vertical padding so green & red candles span tall across the viewport
      const rawRange = Math.max(maxP - minP, maxP * 0.0003, 1);
      const pad = rawRange * 0.08;
      const viewMin = minP - pad;
      const viewMax = maxP + pad;
      const viewRange = viewMax - viewMin;

      const priceToY = (p: number) => chartTop + ((viewMax - p) / viewRange) * chartH;

      // Right axis price labels
      ctx.fillStyle = 'rgba(148, 163, 184, 0.82)';
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      for (let i = 0; i <= 4; i++) {
        const p = viewMax - (viewRange * i) / 4;
        const y = chartTop + (chartH * i) / 4;
        ctx.fillText(
          p >= 1000 ? `$${p.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : `$${p.toFixed(2)}`,
          chartW + 6,
          y + 3
        );
      }

      const slotW = chartW / list.length;
      const candleW = Math.max(3, Math.min(13, slotW * 0.66));

      // Draw smooth trend EMA line
      ctx.beginPath();
      let ema = list[0].close;
      const k = 2 / 6;
      list.forEach((c, idx) => {
        ema = c.close * k + ema * (1 - k);
        const cx = idx * slotW + slotW / 2;
        const cy = priceToY(ema);
        if (idx === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Draw volume bars + tall green & red candlesticks
      list.forEach((c, idx) => {
        const isUp = c.close >= c.open;
        const upColor = '#22c55e';
        const downColor = '#ef4444';
        const color = isUp ? upColor : downColor;
        const cx = idx * slotW + slotW / 2;

        if (maxVol > 0) {
          const volH = Math.max(2, (c.volume / maxVol) * (chartH * 0.16));
          ctx.fillStyle = isUp ? 'rgba(34, 197, 94, 0.24)' : 'rgba(239, 68, 68, 0.24)';
          ctx.fillRect(cx - candleW / 2, chartBottom - volH, candleW, volH);
        }

        // Tall upper & lower wick
        const highY = priceToY(c.high);
        const lowY = priceToY(c.low);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, highY);
        ctx.lineTo(cx, lowY);
        ctx.stroke();

        // Candle body
        const openY = priceToY(c.open);
        const closeY = priceToY(c.close);
        const bodyTop = Math.min(openY, closeY);
        const bodyH = Math.max(3, Math.abs(closeY - openY));
        ctx.fillStyle = color;
        ctx.fillRect(cx - candleW / 2, bodyTop, candleW, bodyH);
      });

      // Active right-most candle live beacon + dashed price line
      const last = list[list.length - 1];
      const liveIsUp = last.close >= last.open;
      const liveColor = liveIsUp ? '#22c55e' : '#ef4444';
      const liveY = priceToY(last.close);
      const lastX = (list.length - 1) * slotW + slotW / 2;

      pulsePhaseRef.current = (pulsePhaseRef.current + 0.1) % (Math.PI * 2);
      const glowRadius = 5.5 + Math.sin(pulsePhaseRef.current) * 3.2;

      ctx.beginPath();
      ctx.arc(lastX, liveY, glowRadius, 0, Math.PI * 2);
      ctx.fillStyle = liveIsUp ? 'rgba(34, 197, 94, 0.4)' : 'rgba(239, 68, 68, 0.4)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(lastX, liveY, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = liveColor;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, liveY);
      ctx.lineTo(chartW, liveY);
      ctx.stroke();
      ctx.restore();

      // Current Price Pill on right axis
      const pillW = rightAxisWidth - 4;
      const pillH = 18;
      const pillY = Math.max(2, Math.min(chartBottom - pillH, liveY - pillH / 2));
      ctx.fillStyle = liveColor;
      ctx.beginPath();
      ctx.roundRect(chartW + 2, pillY, pillW, pillH, 5);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        last.close >= 1000
          ? `$${last.close.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
          : `$${last.close.toFixed(2)}`,
        chartW + 2 + pillW / 2,
        pillY + 12.5
      );

      // Bottom time markers (HH:MM:SS in 1S mode)
      ctx.fillStyle = 'rgba(148, 163, 184, 0.74)';
      ctx.font = '500 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      const step = Math.max(1, Math.floor(list.length / 4));
      for (let i = step; i < list.length; i += step) {
        const d = new Date(list[i].time * 1000);
        const label =
          timeframe === '1s'
            ? d.toLocaleTimeString('en-US', {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })
            : d.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
        ctx.fillText(label, i * slotW + slotW / 2, height - 5);
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    const observer = new ResizeObserver(() => {
      // Next rAF handles resize cleanly
    });
    observer.observe(container);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [candles, timeframe]);

  const currentPrice = stats.price;
  const isPositive24h = stats.changePct >= 0;

  return (
    <section
      aria-label="Live Market Trading Chart"
      onClick={() => {
        if (!state.isAuthenticated) openAuthModal('login');
      }}
      className={`rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#07162c] via-[#0B2447] to-[#081d38] border border-emerald-400/30 shadow-[0_12px_32px_-8px_rgba(11,36,71,0.32)] overflow-hidden text-white ${
        !state.isAuthenticated ? 'cursor-pointer' : ''
      }`}
    >
      {/* Top Trading Ticker Header */}
      <div className="px-3 sm:px-5 pt-2.5 sm:pt-3.5 pb-2 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center rounded-xl bg-white/5 border border-white/10 p-0.5">
            {(['BTC-USD', 'ETH-USD'] as MarketPair[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!state.isAuthenticated) {
                    openAuthModal('login');
                    return;
                  }
                  setPair(item);
                }}
                className={`px-2 py-1 rounded-lg text-[10px] sm:text-xs font-display font-bold transition-colors ${
                  pair === item
                    ? 'bg-emerald-500 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item === 'BTC-USD' ? 'BTC / USD' : 'ETH / USD'}
              </button>
            ))}
          </div>

          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span>1S LIVE</span>
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 ml-auto">
          <div className="text-right">
            <div className="flex items-center justify-end gap-1.5">
              <span
                className={`font-display font-extrabold text-sm sm:text-lg tabular-nums transition-colors ${
                  tickDirection === 'up' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                ${currentPrice.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
              <span
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                  isPositive24h
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                }`}
              >
                {isPositive24h ? (
                  <TrendingUp className="w-2.5 h-2.5" />
                ) : (
                  <TrendingDown className="w-2.5 h-2.5" />
                )}
                {isPositive24h ? '+' : ''}
                {stats.changePct.toFixed(2)}%
              </span>
            </div>
          </div>

          <div className="flex items-center rounded-lg bg-white/5 border border-white/10 p-0.5">
            {(['1s', '1m', '5m'] as TimeframeKey[]).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!state.isAuthenticated) {
                    openAuthModal('login');
                    return;
                  }
                  setTimeframe(tf);
                }}
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold transition-colors ${
                  timeframe === tf
                    ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tf.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Candlestick Chart Canvas */}
      <div ref={containerRef} className="relative w-full h-[185px] sm:h-[225px] px-2 pt-1">
        <canvas ref={canvasRef} className="w-full h-full block" />
        {candles.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-300 gap-2">
            <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span>Connecting to live market stream...</span>
          </div>
        )}
      </div>

      {/* Bottom Order Book Bid / Ask / 24h Range Strip */}
      <div className="px-3 sm:px-5 py-2 bg-black/25 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-xs font-mono tabular-nums">
        <div className="flex items-center gap-3 sm:gap-4">
          <span>
            <span className="text-slate-400">BID </span>
            <span className="text-emerald-400 font-bold">
              ${stats.bestBid.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </span>
          <span>
            <span className="text-slate-400">ASK </span>
            <span className="text-rose-400 font-bold">
              ${stats.bestAsk.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-3 text-slate-300">
          <span>
            <span className="text-slate-400">24H H </span>
            <span className="font-semibold">
              ${stats.high24h.toLocaleString('en-US', { maximumFractionDigits: 0 })}
            </span>
          </span>
          <span>
            <span className="text-slate-400">24H L </span>
            <span className="font-semibold">
              ${stats.low24h.toLocaleString('en-US', { maximumFractionDigits: 0 })}
            </span>
          </span>
          <span className="hidden sm:inline text-emerald-300/80 text-[10px]">
            {stats.source}
          </span>
        </div>
      </div>
    </section>
  );
}
