import sys
p='laravel-ref/app/Support/Permissions.php'; s=open('t4b/drift/Permissions.php.orig').read()
if sys.argv[1]=='data':
    o="        'manager' => ['*'],\n"; assert s.count(o)==1; s=s.replace(o,"        'manager' => ['dashboard'],\n")
elif sys.argv[1]=='logic':
    o="        return self::entersBySections($user) || WhatsAppInbox::canView($user);"; assert s.count(o)==1; s=s.replace(o,"        return self::entersBySections($user);")
open(p,'w').write(s); print('mutated', sys.argv[1])
