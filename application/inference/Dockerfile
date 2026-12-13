FROM python:3.12-slim
WORKDIR /service
COPY pyproject.toml ./
ARG MODE=mock
RUN python -c "import tomllib; p=tomllib.load(open('pyproject.toml','rb'))['project']; print(*p['dependencies'], *(p['optional-dependencies']['live'] if '$MODE' == 'live' else []), sep='\n')" > /tmp/deps.txt \
 && pip install --no-cache-dir -r /tmp/deps.txt
COPY app/ app/
ENV INFERENCE_MODE=${MODE} LORA_PATH=/models/pytorch_lora_weights.safetensors
EXPOSE 8000
CMD ["uvicorn","app.main:create_app","--factory","--host","0.0.0.0","--port","8000"]
