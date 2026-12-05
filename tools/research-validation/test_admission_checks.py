import unittest,tempfile,pathlib,copy,types,json
from admission_checks import compare,independent_module,oracle,semantic
from gate import validate_fixture_classes,check_known_answer
from reference_v1 import Oracle
class GateChecks(unittest.TestCase):
 def test_future_registration_cannot_borrow_retained_admission(self):
  with self.assertRaises(AssertionError):validate_fixture_classes('UNADMITTED_TEST_ID',{'retainedPhase7Scope':True,'executionFeatures':['MARKET_NEXT_OPEN']},[])
 def test_missing_break_even_or_no_signal_fixture_rejected(self):
  with self.assertRaises(AssertionError):validate_fixture_classes('V1',{'executionFeatures':['MARKET_NEXT_OPEN']},[{'name':'profitable'},{'name':'losing'}])
 def test_unsupported_feature_declaration_rejected(self):
  with self.assertRaisesRegex(AssertionError,'Unsupported controlled execution features'):validate_fixture_classes('V1',{'executionFeatures':['PARTIAL_EXITS']},[])
 def test_missing_independent_ledger_anchors_rejected(self):
  with self.assertRaisesRegex(AssertionError,'known-answer ledger anchors'):check_known_answer({'name':'profitable'},{})
 def test_canonical_dependency_rejected(self):
  with tempfile.TemporaryDirectory()as d:
   p=pathlib.Path(d);(p/'bad_oracle.py').write_text('import subprocess\n')
   with self.assertRaises(ValueError):independent_module(p,'bad_oracle')
 def test_timestamp_risk_and_schema_mismatch_fail(self):
  for a,b in [({'time':100},{'time':101}),({'quantity':100},{'quantity':99}),({'side':1},{'side':-1}),({'cash':0},{'cash':0,'extra':True})]:
   with self.assertRaises(AssertionError):compare(a,b)
 def test_v1_activation_index_is_independent_and_respected(self):
  from reference_v1 import run
  q=json.loads(pathlib.Path(__file__).with_name('known-answers.json').read_text())[0]['request'];q['config']['signalStartIndex']=9;self.assertEqual(run(q)['signals'],[])
 def test_future_leak_in_an_existing_oracle_is_detected(self):
  q=json.loads((pathlib.Path(__file__).with_name('known-answers.json')).read_text())[0]['request'];prefix=q['candles'][:-1]
  def bad_prepare(req):
   model=Oracle(req['config']);original=model.on_close
   def leaking(row,view):
    out=original(row,view)
    for s in out:s['stop']=req['candles'][-1]['close']
    return out
   model.on_close=leaking;return model
  bad=types.SimpleNamespace(prepare=bad_prepare);mut=copy.deepcopy(q);mut['candles'][-1]['close']+=1;mut['candles'][-1]['high']+=1
  with self.assertRaises(AssertionError):compare(semantic(oracle(bad,q,prefix),q['config']['from']),semantic(oracle(bad,mut,prefix),q['config']['from']))
if __name__=='__main__':unittest.main()
