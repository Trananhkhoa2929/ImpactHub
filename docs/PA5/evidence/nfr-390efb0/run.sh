# usage: run.sh NAME USERS DURATION_S RAMP_S
S=/private/tmp/claude-501/s/374271400403/scratchpad; L=$S/load
rm -f $L/$1.jtl
{ echo "start $(date '+%F %T %z')"; echo "before: $(uptime)"; } > $L/$1.env
cd $L && HEAP="-Xms256m -Xmx1g" $S/jm/apache-jmeter-5.6.3/bin/jmeter -n -t $L/nfr-load.jmx -Jusers=$2 -Jduration=$3 -Jramp=$4 -Jids=$L/campaign-ids.csv -l $L/$1.jtl -j $L/$1.jmeter.log > $L/$1.console.txt 2>&1
{ echo "end $(date '+%F %T %z')"; echo "after: $(uptime)"; } >> $L/$1.env
grep "summary =" $L/$1.console.txt | tail -1; cat $L/$1.env
