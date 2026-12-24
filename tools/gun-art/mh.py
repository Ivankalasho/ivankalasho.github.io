# My own reader for the CC0 MakeHuman data
import gzip, json, struct, numpy as np
A='data/'
T={'Uint32Array':'<u4','Uint8Array':'u1','Float32Array':'<f4','Uint16Array':'<u2','Int16Array':'<i2','Int8Array':'i1','Int32Array':'<i4'}
def pack(f):
    b=gzip.decompress(open(A+f,'rb').read()); n=struct.unpack('<I',b[4:8])[0]; j=json.loads(b[8:8+n].decode('utf8')); o=8+n
    a={}
    for q in j['arrays']:
        t=np.dtype(T[q['type']]); a[q['name']]=np.frombuffer(b,t,q['length'],o+q['offset']).copy()
    return j['meta'],a,j['arrays'],o,len(b)
