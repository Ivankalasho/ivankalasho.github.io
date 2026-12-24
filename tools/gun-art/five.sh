cd "$(dirname "$0")"; rm -f sold.done
for n in tan grey; do python3 soldier.py $n > $n.log 2>&1 & done; wait; for n in black blue; do python3 soldier.py $n > $n.log 2>&1 & done; wait; python3 soldier.py olive > olive.log 2>&1
python3 grips.py green tan grey black blue olive > grips.log 2>&1; bash putgreen.sh green tan grey black blue olive; echo built > sold.done
