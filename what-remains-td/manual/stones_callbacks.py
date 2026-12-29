# WHAT REMAINS · callbacks for the Script TOPs data_params, data_stones, data_fields
def onSetupParameters(scriptOp):
    return

def onPulse(par):
    return

def onCook(scriptOp):
    scriptOp.copyNumpyArray(op('/project1/stones').module.array_for(scriptOp.name[5:]))
    return
