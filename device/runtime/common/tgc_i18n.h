/*
 * tgc i18n — tiny table-driven UI translation for the goggles. SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * No locale library: the English source text is the key, and the installed version's i18n file
 * (generated from tgc_i18n.txt) maps it to Chinese. With the language at "en" (the default) or for
 * a key not in the table, the key itself is returned, so existing behaviour and protocols are
 * unchanged.
 */
#ifndef TGC_I18N_H
#define TGC_I18N_H

#define TGC_LANG_EN 0
#define TGC_LANG_ZH 1

/* Current device language, from core.settings' "language" setting (en unless stored as "zh").
 * Each process caches the config file's stat once a second; callers are single-threaded UI code. */
int tgc_lang(void);
/* Forget the cached language (tests, and after the setting is written). */
void tgc_lang_reload(void);

/* The text for key: Chinese when the language is zh and the key is in the table, else key. */
const char *tgc_tr(const char *key);

/* tgc_tr(key) as a printf format, formatted into a short-lived static buffer (4 rotating slots,
 * 384 bytes each; the result is valid until four more tgc_tr_fmt calls). The English template
 * determines the arguments; a translation may use fewer of them but never reorders them. */
const char *tgc_tr_fmt(const char *key, ...) __attribute__((format(printf, 1, 2)));

#endif
