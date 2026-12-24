/* English-only tgc i18n stubs: the network host tests link src/ without tgc.c. */
#include <stdarg.h>
#include <stdio.h>
#include "../../../device/runtime/common/tgc_i18n.h"

int tgc_lang(void) { return TGC_LANG_EN; }
void tgc_lang_reload(void) {}
const char *tgc_tr(const char *key) { return key; }
const char *tgc_tr_fmt(const char *key, ...) {
    static char buf[4][1024];
    static int n;
    char *out = buf[n++ & 3];
    va_list ap;
    va_start(ap, key);
    vsnprintf(out, sizeof buf[0], key, ap);
    va_end(ap);
    return out;
}
