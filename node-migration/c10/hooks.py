#!/usr/bin/env python3
"""C10 — يطبّق إصلاحاتِ الأمان الأربعة على مرجع Laravel في نسخة اختبار (لا يُودَع ناتجُه). آمنُ الإعادة. وربطُ المسارات والجرس صار في الشجرة المدموجة."""
import pathlib, re, subprocess
root = pathlib.Path(__file__).resolve().parent.parent
# إصلاحاتُ الأمان الأربعة المعتمدة (فرعُ Laravel ‏fix/account-recovery-and-restore) تُطبَّق على المرجع إلى أن تُدمج في main: يُقارَن Node بـLaravel المُصلَح
patch = root / 'c10/laravel-fix.patch'
ref = root / 'laravel-ref'
# الحكمُ من ملفٍّ يغيّره الإصلاح لا من ملفٍّ يضيفه: إعادةُ استخراج المرجع (setup.sh) تردّ الأوّلَ وتُبقي الثاني، فيبدو مُصلَحًا وليس كذلك
if patch.exists() and ref.exists() and 'PermissionList' not in (ref / 'app/Models/User.php').read_text():
    for added in re.findall(r'^--- /dev/null\n\+\+\+ b/(\S+)', patch.read_text(), re.M):
        (ref / added).unlink(missing_ok=True)
    subprocess.run(['patch', '-p1', '--forward', '--no-backup-if-mismatch', '-s', '-i', str(patch)], cwd=ref, check=True)
    subprocess.run(['composer', 'dump-autoload', '-q'], cwd=ref, check=False)
if patch.exists() and ref.exists():  # وقاموسُ Node من المرجع المُصلَح
    (root.parent / 'lang/en.json').write_text((ref / 'lang/en.json').read_text())
    subprocess.run(['node', 'scripts/prepare-lang.mjs'], cwd=root / 'server', check=True, stdout=subprocess.DEVNULL)
