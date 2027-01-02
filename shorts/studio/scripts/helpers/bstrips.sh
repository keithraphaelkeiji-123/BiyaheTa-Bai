cd /home/user/BiyaheTa-Bai/shorts/studio; S=${OUT:-/tmp/shorts_qa}; mkdir -p $S; H=$PWD/scripts/helpers; rm -rf $S/st $S/fs
V=booth C2=BoothShort PG=1 K=0.25 $H/still2.sh st 10 $(seq -s, 5 10 1956); V=booth python3 $H/sheets.py st
F=$(python3 -c "
L=[0,60,100,160,222,294,324,380,446,488,552,588,624,670,730,780,830,886,924,966,1005,1046,1086,1130,1174,1216,1266,1312,1372,1428,1488,1550,1622,1704,1772,1840,1888,1957]
print(','.join(str(a+int((b-a)*.62)) for a,b in zip(L,L[1:])))")
V=booth C2=BoothShort PG=1 K=0.5 $H/still2.sh fs 6 $F; ls $S/fs/*.png | wc -l
