cd "$(dirname "$0")"; A=../../assets/gun
for n in "$@"; do cp out/$n.webp out/${n}_n.webp out/${n}_r.webp $A/; python3 -c "import zlib,sys; open('$A/$n.bin','wb').write(zlib.compress(open('out/$n.bin','rb').read(),9))"; done
