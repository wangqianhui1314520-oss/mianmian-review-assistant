"""Current Windows user only; never ship the credential."""
import ctypes as ct
from ctypes import wintypes as wt
import getpass, os, re, sys, tempfile
from pathlib import Path

def location():
    return Path(os.environ['LOCALAPPDATA']) / 'TaoReview' / 'markyin.key'

class Blob(ct.Structure):
    _fields_=[('n',wt.DWORD),('p',ct.c_void_p)]

def dpapi(value,encrypt):
    buf=ct.create_string_buffer(value)
    inp=Blob(len(value),ct.addressof(buf))
    out=Blob()
    crypt=ct.WinDLL('crypt32',use_last_error=True)
    fn=crypt.CryptProtectData if encrypt else crypt.CryptUnprotectData
    fn.argtypes=[ct.POINTER(Blob),ct.c_void_p,ct.c_void_p,ct.c_void_p,ct.c_void_p,wt.DWORD,ct.POINTER(Blob)]
    fn.restype=wt.BOOL
    if not fn(ct.byref(inp),None,None,None,None,1,ct.byref(out)):
        raise OSError('Windows 凭据保护操作失败')
    try:return ct.string_at(out.p,out.n)
    finally:
        ct.memset(out.p,0,out.n)
        ct.windll.kernel32.LocalFree(ct.c_void_p(out.p))
        ct.memset(buf,0,len(buf))

def read():
    if sys.platform!='win32':return ''
    try:
        val=dpapi(location().read_bytes(),False).decode('ascii')
        return val if re.fullmatch(r'[\x21-\x7e]{12,500}',val) else ''
    except (KeyError,ValueError,OSError):return ''

def install():
    if not sys.stdin.isatty():raise RuntimeError('需要交互式终端')
    key=getpass.getpass('Markyin API Key (hidden): ').strip()
    if not re.fullmatch(r'[\x21-\x7e]{12,500}',key):raise ValueError('无效输入')
    enc=dpapi(key.encode('ascii'),True)
    if dpapi(enc,False)!=key.encode('ascii'):raise RuntimeError('存储校验失败')
    path=location()
    path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as f:
        f.write(enc)
    os.replace(f.name,path)
    print('DPAPI OK' if read()==key else 'DPAPI ERROR')

if __name__=='__main__':install()
