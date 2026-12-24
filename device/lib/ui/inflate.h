/* Minimal zlib/DEFLATE decompressor for the compressed font atlases (RFC 1950/1951). */
#ifndef TG_UI_INFLATE_H
#define TG_UI_INFLATE_H

#include <stddef.h>
#include <stdint.h>
#include <string.h>

typedef struct {
    const uint8_t *in;
    size_t inlen, inpos;
    uint32_t bits;
    int nbits;
    uint8_t *out;
    size_t outlen, outpos;
    int bad;
} tg_inf;

typedef struct { int16_t count[16]; int16_t symbol[288]; } tg_huff;

static int tg_inf_bits(tg_inf *s, int n) {
    while (s->nbits < n) {
        if (s->inpos >= s->inlen) { s->bad = 1; return 0; }
        s->bits |= (uint32_t)s->in[s->inpos++] << s->nbits;
        s->nbits += 8;
    }
    int v = (int)(s->bits & ((1u << n) - 1));
    s->bits >>= n;
    s->nbits -= n;
    return v;
}

static int tg_inf_build(tg_huff *h, const int16_t *lens, int n) {
    int16_t offs[16];
    int len;
    for (len = 0; len <= 15; len++) h->count[len] = 0;
    for (int i = 0; i < n; i++) {
        if (lens[i] < 0 || lens[i] > 15) return 0;
        h->count[lens[i]]++;
    }
    h->count[0] = 0;
    int left = 1;
    for (len = 1; len <= 15; len++) {
        left <<= 1;
        left -= h->count[len];
        if (left < 0) return 0;
    }
    offs[1] = 0;
    for (len = 1; len < 15; len++) offs[len + 1] = (int16_t)(offs[len] + h->count[len]);
    for (int i = 0; i < n; i++)
        if (lens[i]) h->symbol[offs[lens[i]]++] = (int16_t)i;
    return 1;
}

static int tg_inf_decode(tg_inf *s, const tg_huff *h) {
    int code = 0, first = 0, index = 0;
    for (int len = 1; len <= 15; len++) {
        code |= tg_inf_bits(s, 1);
        if (s->bad) return -1;
        int count = h->count[len];
        if (code - count < first) return h->symbol[index + (code - first)];
        index += count;
        first += count;
        first <<= 1;
        code <<= 1;
    }
    return -1;
}

static int tg_ui_inflate(const uint8_t *in, size_t inlen, uint8_t *out, size_t outlen) {
    static const uint16_t len_base[29] = {
        3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59,
        67, 83, 99, 115, 131, 163, 195, 227, 258
    };
    static const uint8_t len_extra[29] = {
        0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0
    };
    static const uint16_t dist_base[30] = {
        1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769,
        1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577
    };
    static const uint8_t dist_extra[30] = {
        0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13
    };
    static const uint8_t order[19] = { 16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15 };
    if (inlen < 6) return -1;
    unsigned cmf = in[0], flg = in[1];
    if ((cmf & 0x0f) != 8 || (cmf >> 4) > 7 || ((cmf << 8) | flg) % 31 != 0 || (flg & 0x20)) return -1;
    tg_inf s = { in, inlen, 2, 0, 0, out, outlen, 0, 0 };
    tg_huff lit, dist;
    int last;
    do {
        last = tg_inf_bits(&s, 1);
        int type = tg_inf_bits(&s, 2);
        if (s.bad) return -1;
        if (type == 0) {
            s.bits = 0;
            s.nbits = 0;
            if (s.inpos + 4 > s.inlen) return -1;
            unsigned len = s.in[s.inpos] | (unsigned)s.in[s.inpos + 1] << 8;
            unsigned nlen = s.in[s.inpos + 2] | (unsigned)s.in[s.inpos + 3] << 8;
            s.inpos += 4;
            if ((len & 0xffffu) != (~nlen & 0xffffu) || len > s.outlen - s.outpos ||
                s.inpos + len > s.inlen)
                return -1;
            memcpy(s.out + s.outpos, s.in + s.inpos, len);
            s.inpos += len;
            s.outpos += len;
        } else if (type == 1 || type == 2) {
            int16_t llens[288], dlens[32];
            if (type == 1) {
                for (int i = 0; i < 288; i++) llens[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8;
                for (int i = 0; i < 32; i++) dlens[i] = 5;
                if (!tg_inf_build(&lit, llens, 288) || !tg_inf_build(&dist, dlens, 32)) return -1;
            } else {
                int16_t lens[320];
                int hlit = tg_inf_bits(&s, 5) + 257;
                int hdist = tg_inf_bits(&s, 5) + 1;
                int hclen = tg_inf_bits(&s, 4) + 4;
                int16_t clens[19] = { 0 };
                if (s.bad || hlit > 286 || hdist > 30) return -1;
                for (int i = 0; i < hclen; i++) {
                    clens[order[i]] = (int16_t)tg_inf_bits(&s, 3);
                    if (s.bad) return -1;
                }
                tg_huff code;
                if (!tg_inf_build(&code, clens, 19)) return -1;
                int total = hlit + hdist, i = 0;
                while (i < total) {
                    int sym = tg_inf_decode(&s, &code);
                    if (sym < 0) return -1;
                    if (sym < 16) {
                        lens[i++] = (int16_t)sym;
                    } else {
                        int repeat, value = 0;
                        if (sym == 16) {
                            if (i == 0) return -1;
                            value = lens[i - 1];
                            repeat = 3 + tg_inf_bits(&s, 2);
                        } else if (sym == 17) {
                            repeat = 3 + tg_inf_bits(&s, 3);
                        } else {
                            repeat = 11 + tg_inf_bits(&s, 7);
                        }
                        if (s.bad || i + repeat > total) return -1;
                        while (repeat--) lens[i++] = (int16_t)value;
                    }
                }
                if (!tg_inf_build(&lit, lens, hlit) || !tg_inf_build(&dist, lens + hlit, hdist)) return -1;
            }
            for (;;) {
                int sym = tg_inf_decode(&s, &lit);
                if (sym < 0) return -1;
                if (sym < 256) {
                    if (s.outpos >= s.outlen) return -1;
                    s.out[s.outpos++] = (uint8_t)sym;
                } else if (sym == 256) {
                    break;
                } else {
                    int li = sym - 257;
                    if (li >= 29) return -1;
                    int len = len_base[li] + tg_inf_bits(&s, len_extra[li]);
                    int ds = tg_inf_decode(&s, &dist);
                    if (s.bad || ds < 0 || ds >= 30) return -1;
                    int d = dist_base[ds] + tg_inf_bits(&s, dist_extra[ds]);
                    if (s.bad || d <= 0 || (size_t)d > s.outpos || (size_t)len > s.outlen - s.outpos) return -1;
                    while (len--) {
                        s.out[s.outpos] = s.out[s.outpos - (size_t)d];
                        s.outpos++;
                    }
                }
            }
        } else {
            return -1;
        }
    } while (!last);
    return s.bad || s.outpos != s.outlen ? -1 : 0;
}

#endif
