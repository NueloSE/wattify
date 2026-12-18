# Wattify Fiber nodes: hub (the agent) + operator (the payee) + websocat (browser WS -> hub P2P).
FROM debian:bookworm-slim

ARG TARGETARCH
ARG FNN_VERSION=v0.10.1
ARG WEBSOCAT_VERSION=v1.14.2

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl openssl tini jq \
 && rm -rf /var/lib/apt/lists/*

# Downloads are pinned by SHA-256 so the image only contains the binaries we checked.
RUN set -eux; \
    case "$TARGETARCH" in \
      arm64) FNN_ARCH=aarch64; FNN_SHA=015241859f52abfd3d3c3debb4081f879b97fca73700ec007488c1468e34e06b; \
             WS_ARCH=aarch64-unknown-linux-musl; WS_SHA=cdd6b0bee24c81c537cb9ef257b433625355e0bbe002235f8df1e70acbd2c1dd ;; \
      amd64) FNN_ARCH=x86_64; FNN_SHA=a60206ba5f7056ba939cb889c9468f9892f9279c4e735ff3cdd555a692586bd7; \
             WS_ARCH=x86_64-unknown-linux-musl; WS_SHA=cd26f92cb507f620e2d54fe6e126f4dc191f3eee90f2b53bccf07eac0645ec84 ;; \
      *) echo "unsupported arch $TARGETARCH"; exit 1 ;; \
    esac; \
    curl -fsSL -o /tmp/fnn.tgz "https://github.com/nervosnetwork/fiber/releases/download/${FNN_VERSION}/fnn_${FNN_VERSION}-${FNN_ARCH}-linux-portable.tar.gz"; \
    echo "${FNN_SHA}  /tmp/fnn.tgz" | sha256sum -c -; \
    mkdir -p /opt/fnn && tar xzf /tmp/fnn.tgz -C /opt/fnn && rm /tmp/fnn.tgz; \
    curl -fsSL -o /usr/local/bin/websocat "https://github.com/vi/websocat/releases/download/${WEBSOCAT_VERSION}/websocat.${WS_ARCH}"; \
    echo "${WS_SHA}  /usr/local/bin/websocat" | sha256sum -c -; \
    chmod +x /usr/local/bin/websocat; \
    ln -s /opt/fnn/fnn-cli /usr/local/bin/fnn-cli

# /data is mounted from outside: the fiber-data volume in Compose, a volume on Railway (which rejects VOLUME).
RUN useradd --system --create-home --uid 10001 fiber && mkdir -p /data && chown fiber:fiber /data
COPY --chown=root:root config/ /etc/wattify/
COPY --chown=root:root start.sh /usr/local/bin/start.sh
RUN chmod 755 /usr/local/bin/start.sh

USER fiber
# 8227 hub RPC · 8237 operator RPC · 8231 websocat (browser P2P). Never publish RPC beyond localhost.
EXPOSE 8227 8237 8231
# tini -g forwards SIGTERM to every process so nodes shut down cleanly (channel state is flushed).
ENTRYPOINT ["/usr/bin/tini", "-g", "--"]
CMD ["/usr/local/bin/start.sh"]
