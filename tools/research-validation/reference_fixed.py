"""Independent prepared detectors for the five retained Phase7 fixed profiles."""
from reference.signals import create_model

def prepare(request):
 config=request['config'];return create_model(request['strategyId'],config['configuration'],request['candles'],{**config,'symbol':request['symbol']})
