/*
 * Host check for tgc_lang / tgc_tr / tgc_tr_fmt (device/runtime/common/tgc.c). Runs behind
 * i18n.test.ts with TG_ROOT pointing at a temp tree; the config file lives at the contract's
 * config path, like on the goggles.
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include "tgc.h"

static int fails;
#define CHECK(cond, msg) do { if (!(cond)) { printf("FAIL: %s\n", msg); fails++; } } while (0)

static void write_lang(const char *root, const char *conf)
{
    char p[512];
    snprintf(p, sizeof p, "%s/data/tinkerglass/config/core.settings.conf", root);
    if (!conf) { unlink(p); return; }
    FILE *f = fopen(p, "w");
    if (!f) { perror(p); exit(2); }
    fputs(conf, f);
    fclose(f);
}

int main(void)
{
    const char *root = getenv("TG_ROOT");
    if (!root) { fprintf(stderr, "TG_ROOT is not set\n"); return 2; }

    /* No config file: English, every key is returned unchanged. */
    write_lang(root, NULL);
    tgc_lang_reload();
    CHECK(tgc_lang() == TGC_LANG_EN, "default language is English");
    CHECK(!strcmp(tgc_tr("Home"), "Home"), "English key returned as is");
    CHECK(!strcmp(tgc_tr("a key that is not in the table"), "a key that is not in the table"), "unknown key falls back to English");
    CHECK(!strcmp(tgc_tr(NULL), ""), "NULL key is safe");
    CHECK(!strcmp(tgc_tr_fmt("%d more mod%s", 2, "s"), "2 more mods"), "English template formats");

    /* Stored as zh: table lookup, the English choice label stays meaningful, templates keep argument order. */
    write_lang(root, "other=1\nlanguage=zh\n");
    tgc_lang_reload();
    CHECK(tgc_lang() == TGC_LANG_ZH, "language=zh selects Chinese");
    CHECK(!strcmp(tgc_tr("Home"), "主页"), "table lookup");
    CHECK(!strcmp(tgc_tr("a key that is not in the table"), "a key that is not in the table"), "unknown key falls back to English in zh");
    CHECK(!strcmp(tgc_tr("%d more mod%s"), "%d more mod%s"), "a template is not translated without arguments");
    CHECK(!strcmp(tgc_tr_fmt("%d more mod%s", 3, ""), "还有 3 个模组"), "Chinese template formats");
    CHECK(!strcmp(tgc_tr_fmt("Waiting for a viewer on %s:%d", "192.168.4.1", 5000),
                 "等待观看者连接 192.168.4.1:5000"), "two placeholders keep their order");
    CHECK(!strcmp(tgc_tr_fmt("No video signal on %.*s (%d MHz). Check the video transmitter or select another channel in More > tinkerglass > Mods > Analog FPV",
                             2, "R5", 5806),
                 "R5（5806 MHz）上没有视频信号。请检查图传发射机，或在 更多 > tinkerglass > 模组 > Analog FPV 中选择其他频道"),
          "long message with precision and width specifiers");
    CHECK(tgc_lang() == TGC_LANG_ZH, "unknown format key still formats");

    /* Four rotating buffers: four results stay valid together. */
    const char *a = tgc_tr_fmt("%d more mod%s", 1, "");
    const char *b = tgc_tr_fmt("%d more mod%s", 2, "");
    const char *c = tgc_tr_fmt("%d more mod%s", 3, "");
    const char *d = tgc_tr_fmt("%d more mod%s", 4, "");
    CHECK(!strcmp(a, "还有 1 个模组") && !strcmp(b, "还有 2 个模组") && !strcmp(c, "还有 3 个模组") &&
          !strcmp(d, "还有 4 个模组"), "four rotating format slots");

    /* Values other than en/zh, and a file without the key, are English. */
    write_lang(root, "language=fr\n");
    tgc_lang_reload();
    CHECK(tgc_lang() == TGC_LANG_EN, "unknown language value is English");
    CHECK(!strcmp(tgc_tr("Home"), "Home"), "unknown language falls back to English text");
    write_lang(root, "language=zh-CN\n");
    tgc_lang_reload();
    CHECK(tgc_lang() == TGC_LANG_EN, "language values are matched exactly");
    write_lang(root, "other=1\n");
    tgc_lang_reload();
    CHECK(tgc_lang() == TGC_LANG_EN, "missing language key is English");

    /* Back to zh, then removed: the default returns. */
    write_lang(root, "language=zh\n");
    tgc_lang_reload();
    CHECK(tgc_lang() == TGC_LANG_ZH, "zh again");
    write_lang(root, NULL);
    tgc_lang_reload();
    CHECK(tgc_lang() == TGC_LANG_EN, "removing the file returns to English");
    CHECK(!strcmp(tgc_tr("Home"), "Home"), "English text after removing the file");

    if (fails) { printf("%d failure(s)\n", fails); return 1; }
    printf("i18n: all checks passed\n");
    return 0;
}
