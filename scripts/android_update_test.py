"""ติดตั้ง APK รุ่นเก่า กรอกชื่อผู้เล่น ติดตั้งรุ่นใหม่ทับ แล้วตรวจว่าชื่อยังอยู่
ใช้: python android_update_test.py old.apk new.apk โฟลเดอร์ภาพ"""
import re, subprocess, sys, time
import xml.etree.ElementTree as ET

PKG = 'th.organica.game'
old, new, out = sys.argv[1:4]


def adb(*a, check=True):
    r = subprocess.run(['adb', *a], capture_output=True)
    text = (r.stdout + r.stderr).decode('utf8', 'replace')
    if check and r.returncode:
        raise SystemExit(f'adb {a} failed: {text}')
    return text


def shot(name):
    with open(f'{out}/{name}.png', 'wb') as f:
        f.write(subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout)


def nodes():
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml', check=False)
    xml = adb('exec-out', 'cat', '/sdcard/ui.xml', check=False)
    try:
        return list(ET.fromstring(xml[xml.index('<?xml'):]).iter('node'))
    except (ValueError, ET.ParseError):
        return []


def wait_for(test, what, seconds=90):
    end = time.time() + seconds
    while time.time() < end:
        now = nodes()
        found = [n for n in now if test(n)]
        if found:
            return found
        # Android แนะนำวิธีออกจากโหมดเต็มจอครั้งแรกที่เปิด ผู้เล่นต้องกดตกลงหนึ่งครั้ง
        for n in now:
            if n.get('text') == 'Got it':
                shot('fullscreen-tip')
                tap(n)
        time.sleep(2)
    shot('failed')
    print('บนจอมี:', [n.get('text') for n in nodes() if n.get('text')][:30])
    raise SystemExit(f'ไม่พบ {what}')


def tap(n):
    x1, y1, x2, y2 = map(int, re.findall(r'\d+', n.get('bounds')))
    adb('shell', 'input', 'tap', str((x1 + x2) // 2), str((y1 + y2) // 2))
    time.sleep(1.5)


def start():
    adb('shell', 'am', 'start', '-W', '-n', f'{PKG}/.MainActivity')


def version():
    d = adb('shell', 'dumpsys', 'package', PKG)
    return {k: re.search(k + r'=(.+)', d).group(1).split()[0] for k in ('versionCode', 'versionName')}


is_input = lambda n: n.get('class') == 'android.widget.EditText'
adb('install', old)
v1 = version(); print('รุ่นเก่า', v1)
start()
wait_for(is_input, 'ช่องกรอกชื่อ', 150)
shot('1-old')
for i, text in enumerate(['6/1', '7', 'Somying']):
    tap(wait_for(is_input, 'ช่องกรอก')[i])
    adb('shell', 'input', 'text', text)
adb('shell', 'input', 'keyevent', '66')  # Enter ส่งแบบฟอร์ม
wait_for(lambda n: 'แบบทดสอบก่อนเรียน' in (n.get('text') or ''), 'แบบทดสอบก่อนเรียน')
shot('2-old-quiz')
time.sleep(12)  # ให้ WebView เขียนข้อมูลลงเครื่อง
adb('shell', 'am', 'force-stop', PKG)

print('อัปเดตทับ:', adb('install', '-r', new).strip().splitlines()[-1])
v2 = version(); print('รุ่นใหม่', v2)
assert int(v2['versionCode']) > int(v1['versionCode']), 'เลขรุ่นไม่เพิ่ม'
start()
wait_for(lambda n: 'Somying' in (n.get('text') or ''), 'ชื่อผู้เล่นเดิมหลังอัปเดต')
time.sleep(2)
shot('3-updated')
adb('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0')
adb('shell', 'settings', 'put', 'system', 'user_rotation', '1')
time.sleep(5)
shot('4-landscape')
crash = adb('logcat', '-d', '-b', 'crash')
assert PKG not in crash, crash
print('ผ่าน: อัปเดตทับได้ และข้อมูลผู้เล่นยังอยู่')
