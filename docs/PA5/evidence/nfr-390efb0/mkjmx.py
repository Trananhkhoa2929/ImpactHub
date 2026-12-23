import sys
def p(t,n,v): return f'<{t} name="{n}">{v}</{t}>'
def sp(n,v): return p('stringProp',n,v)
def bp(n,v): return p('boolProp',n,v)
def sampler(name,path,must):
    return f'''<HTTPSamplerProxy guiclass="HttpTestSampleGui" testclass="HTTPSamplerProxy" testname="{name}">
{sp("HTTPSampler.path",path)}{sp("HTTPSampler.method","GET")}{bp("HTTPSampler.use_keepalive","true")}{bp("HTTPSampler.follow_redirects","false")}
<elementProp name="HTTPsampler.Arguments" elementType="Arguments"><collectionProp name="Arguments.arguments"/></elementProp></HTTPSamplerProxy>
<hashTree><ResponseAssertion guiclass="AssertionGui" testclass="ResponseAssertion" testname="status 200">
<collectionProp name="Asserion.test_strings"><stringProp name="1">200</stringProp></collectionProp>{sp("Assertion.test_field","Assertion.response_code")}<intProp name="Assertion.test_type">8</intProp></ResponseAssertion><hashTree/>
<ResponseAssertion guiclass="AssertionGui" testclass="ResponseAssertion" testname="body">
<collectionProp name="Asserion.test_strings"><stringProp name="1">{must}</stringProp></collectionProp>{sp("Assertion.test_field","Assertion.response_data")}<intProp name="Assertion.test_type">16</intProp></ResponseAssertion><hashTree/></hashTree>'''
loop=sampler('list: GET /api/web/bootstrap','/api/web/bootstrap','&quot;campaigns&quot;:[{')+sampler('detail: GET /api/web/bootstrap','/api/web/bootstrap','&quot;campaigns&quot;:[{')+sampler('detail: GET /api/campaigns/{id}/donors','/api/campaigns/${id}/donors?pageSize=50','&quot;items&quot;')
jmx=f'''<?xml version="1.0" encoding="UTF-8"?>
<jmeterTestPlan version="1.2" properties="5.0" jmeter="5.6.3"><hashTree>
<TestPlan guiclass="TestPlanGui" testclass="TestPlan" testname="ImpactHub NFR-01 / NFR-04"><elementProp name="TestPlan.user_defined_variables" elementType="Arguments"><collectionProp name="Arguments.arguments"/></elementProp></TestPlan><hashTree>
<ConfigTestElement guiclass="HttpDefaultsGui" testclass="ConfigTestElement" testname="web origin">{sp("HTTPSampler.domain","127.0.0.1")}{sp("HTTPSampler.port","36050")}{sp("HTTPSampler.protocol","http")}{sp("HTTPSampler.connect_timeout","10000")}{sp("HTTPSampler.response_timeout","60000")}<elementProp name="HTTPsampler.Arguments" elementType="Arguments"><collectionProp name="Arguments.arguments"/></elementProp></ConfigTestElement><hashTree/>
<HeaderManager guiclass="HeaderPanel" testclass="HeaderManager" testname="headers"><collectionProp name="HeaderManager.headers"><elementProp name="" elementType="Header">{sp("Header.name","Accept-Encoding")}{sp("Header.value","gzip, deflate")}</elementProp></collectionProp></HeaderManager><hashTree/>
<CSVDataSet guiclass="TestBeanGUI" testclass="CSVDataSet" testname="campaign ids">{sp("filename","${__P(ids)}")}{sp("variableNames","id")}{sp("delimiter",",")}{bp("recycle","true")}{bp("stopThread","false")}{sp("shareMode","shareMode.all")}{bp("ignoreFirstLine","false")}{bp("quotedData","false")}{sp("fileEncoding","UTF-8")}</CSVDataSet><hashTree/>
<ThreadGroup guiclass="ThreadGroupGui" testclass="ThreadGroup" testname="users">{sp("ThreadGroup.num_threads","${__P(users)}")}{sp("ThreadGroup.ramp_time","${__P(ramp)}")}{bp("ThreadGroup.scheduler","true")}{sp("ThreadGroup.duration","${__P(duration)}")}{sp("ThreadGroup.on_sample_error","continue")}
<elementProp name="ThreadGroup.main_controller" elementType="LoopController" guiclass="LoopControlPanel" testclass="LoopController">{bp("LoopController.continue_forever","false")}<intProp name="LoopController.loops">-1</intProp></elementProp></ThreadGroup><hashTree>
{loop.replace('</hashTree><HTTPSamplerProxy','</hashTree><HTTPSamplerProxy')}
</hashTree></hashTree></hashTree></jmeterTestPlan>'''
open(sys.argv[1],'w').write(jmx)
