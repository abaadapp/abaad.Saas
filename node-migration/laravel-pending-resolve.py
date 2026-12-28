"""حلُّ التعارضات المعروفة بين الطلبات المعلّقة، ملفًّا ملفًّا؛ وما عداها يسقط. stdin: الملفُّ بعلامات التعارض، ومعاملُه مسارُه."""
import json
import re
import sys

path, text = sys.argv[1], sys.stdin.read()


def controller(a, b):  # ‎#508 مع #512: يبقى شرطُ الأوّل ومعه عدُّ الثاني
    assert '$open && InstagramAutomations::available' in a and 'AutomationAccounts::counts' in b
    return "                'can_link' => $open,\n" + b.replace('=> InstagramAutomations::available', '=> $open && InstagramAutomations::available')


def link(a, b):  # ‎#508 مع #513: تبقى رسالةُ الحساب الشخصيّ، وسببُ الرفض بكلمات #508
    assert 'InstagramGraph::why($assigned)' in a and "$assigned['error'] ?:" in b and "$assigned['ok'] && $accounts === []" in b
    return b.replace("$assigned['error'] ?:", 'InstagramGraph::why($assigned) ?:')


RULES = {
    'app/Http/Controllers/Admin/InstagramController.php': controller,
    'app/Support/InstagramLink.php': link,
    'lang/en.json': lambda a, b: a + b,  # سطورٌ جديدةٌ من الجهتين
}
out = re.sub(r'<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n', lambda m: RULES[path](m.group(1), m.group(2)), text, flags=re.S)
assert '<<<<<<<' not in out
if path.endswith('.json'):
    pairs = json.loads(out, object_pairs_hook=list)
    assert len(pairs) == len({k for k, _ in pairs}), 'مفتاحٌ مكرَّر'
sys.stdout.write(out)
