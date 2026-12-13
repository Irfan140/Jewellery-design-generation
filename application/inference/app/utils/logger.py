import json


def event(name, **fields):
    # Modal GPU containers do not run Uvicorn. Both services capture stdout.
    print(json.dumps({"event": name, **fields}), flush=True)
