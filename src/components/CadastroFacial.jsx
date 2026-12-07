import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  RefreshCw,
  ShieldCheck,
  X,
  VideoOff,
  ScanFace,
  LoaderCircle,
} from "lucide-react";

import {
  FaceDetector,
  FilesetResolver,
} from "@mediapipe/tasks-vision";

import "./CadastroFacial.css";

function CadastroFacial({
  funcionario,
  onFechar,
  onConfirmar,
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const streamRef = useRef(null);
  const detectorRef = useRef(null);
  const animationRef = useRef(null);

  const [foto, setFoto] = useState(null);

  const [carregandoCamera, setCarregandoCamera] =
    useState(true);

  const [carregandoDetector, setCarregandoDetector] =
    useState(true);

  const [erro, setErro] = useState("");

  const [statusRosto, setStatusRosto] = useState(
    "Preparando detecção facial..."
  );

  const [rostoValido, setRostoValido] =
    useState(false);

  const [tipoStatus, setTipoStatus] =
    useState("analisando");

  const [quantidadeRostos, setQuantidadeRostos] =
    useState(0);

  const ultimoTempoVideoRef = useRef(-1);

  /* =====================================================
     INICIA MEDIAPIPE + CÂMERA
  ===================================================== */

  useEffect(() => {
    let componenteAtivo = true;

    async function iniciar() {
      try {
        setErro("");
        setCarregandoCamera(true);
        setCarregandoDetector(true);

        /* ===============================================
           1. CARREGA MEDIAPIPE
        =============================================== */

        const vision =
          await FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
          );

        if (!componenteAtivo) return;

        const detector =
          await FaceDetector.createFromOptions(
            vision,
            {
              baseOptions: {
                modelAssetPath:
                  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite",
              },

              runningMode: "VIDEO",

              minDetectionConfidence: 0.6,

              minSuppressionThreshold: 0.3,
            }
          );

        if (!componenteAtivo) {
          detector.close();
          return;
        }

        detectorRef.current = detector;

        setCarregandoDetector(false);

        /* ===============================================
           2. ABRE CÂMERA
        =============================================== */

        if (
          !navigator.mediaDevices ||
          !navigator.mediaDevices.getUserMedia
        ) {
          throw new Error("CAMERA_NAO_SUPORTADA");
        }

        const stream =
          await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: "user",

              width: {
                ideal: 1280,
              },

              height: {
                ideal: 720,
              },
            },

            audio: false,
          });

        if (!componenteAtivo) {
          stream
            .getTracks()
            .forEach((track) => track.stop());

          return;
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;

          await videoRef.current.play();

          setCarregandoCamera(false);

          iniciarDeteccao();
        }
      } catch (error) {
        console.error(
          "Erro no cadastro facial:",
          error
        );

        if (!componenteAtivo) return;

        setCarregandoCamera(false);
        setCarregandoDetector(false);

        if (
          error.name === "NotAllowedError" ||
          error.name === "PermissionDeniedError"
        ) {
          setErro(
            "A permissão da câmera foi bloqueada. Permita o acesso à câmera no navegador."
          );
        } else if (
          error.name === "NotFoundError" ||
          error.name === "DevicesNotFoundError"
        ) {
          setErro(
            "Nenhuma câmera foi encontrada neste dispositivo."
          );
        } else if (
          error.name === "NotReadableError"
        ) {
          setErro(
            "A câmera está sendo utilizada por outro aplicativo ou outra aba."
          );
        } else if (
          error.message ===
          "CAMERA_NAO_SUPORTADA"
        ) {
          setErro(
            "Este navegador não oferece suporte ao acesso à câmera."
          );
        } else {
          setErro(
            "Não foi possível iniciar a detecção facial. Verifique sua conexão e tente novamente."
          );
        }
      }
    }

    iniciar();

    return () => {
      componenteAtivo = false;

      if (animationRef.current) {
        cancelAnimationFrame(
          animationRef.current
        );
      }

      if (streamRef.current) {
        streamRef.current
          .getTracks()
          .forEach((track) => track.stop());

        streamRef.current = null;
      }

      if (detectorRef.current) {
        try {
          detectorRef.current.close();
        } catch {
          // detector já encerrado
        }

        detectorRef.current = null;
      }
    };
  }, []);

  /* =====================================================
     LOOP DE DETECÇÃO
  ===================================================== */

  function iniciarDeteccao() {
    function analisar() {
      const video = videoRef.current;
      const detector = detectorRef.current;

      if (
        !video ||
        !detector ||
        foto
      ) {
        animationRef.current =
          requestAnimationFrame(analisar);

        return;
      }

      if (
        video.readyState >= 2 &&
        video.currentTime !==
          ultimoTempoVideoRef.current
      ) {
        ultimoTempoVideoRef.current =
          video.currentTime;

        try {
          const resultado =
            detector.detectForVideo(
              video,
              performance.now()
            );

          validarRosto(
            resultado.detections || [],
            video.videoWidth,
            video.videoHeight
          );
        } catch (error) {
          console.error(
            "Erro durante detecção:",
            error
          );
        }
      }

      animationRef.current =
        requestAnimationFrame(analisar);
    }

    analisar();
  }

  /* =====================================================
     VALIDAÇÃO DO ENQUADRAMENTO
  ===================================================== */

  function validarRosto(
    deteccoes,
    larguraVideo,
    alturaVideo
  ) {
    const quantidade = deteccoes.length;

    setQuantidadeRostos(quantidade);

    /* Nenhum rosto */

    if (quantidade === 0) {
      setRostoValido(false);

      setTipoStatus("erro");

      setStatusRosto(
        "Nenhum rosto detectado"
      );

      return;
    }

    /* Mais de um rosto */

    if (quantidade > 1) {
      setRostoValido(false);

      setTipoStatus("erro");

      setStatusRosto(
        "Apenas uma pessoa deve aparecer na câmera"
      );

      return;
    }

    const deteccao = deteccoes[0];

    const caixa =
      deteccao.boundingBox;

    if (!caixa) {
      setRostoValido(false);

      setTipoStatus("erro");

      setStatusRosto(
        "Não foi possível analisar o rosto"
      );

      return;
    }

    const centroRostoX =
      caixa.originX +
      caixa.width / 2;

    const centroRostoY =
      caixa.originY +
      caixa.height / 2;

    const centroVideoX =
      larguraVideo / 2;

    const centroVideoY =
      alturaVideo / 2;

    /*
      Quanto o rosto está deslocado em relação
      ao centro da câmera.
    */

    const deslocamentoX =
      (centroRostoX - centroVideoX) /
      larguraVideo;

    const deslocamentoY =
      (centroRostoY - centroVideoY) /
      alturaVideo;

    /*
      Tamanho do rosto proporcional à imagem.
    */

    const proporcaoLargura =
      caixa.width / larguraVideo;

    const proporcaoAltura =
      caixa.height / alturaVideo;

    /* ===============================================
       DISTÂNCIA
    =============================================== */

    if (
      proporcaoLargura < 0.18 ||
      proporcaoAltura < 0.28
    ) {
      setRostoValido(false);

      setTipoStatus("aviso");

      setStatusRosto(
        "Aproxime um pouco o rosto"
      );

      return;
    }

    if (
      proporcaoLargura > 0.55 ||
      proporcaoAltura > 0.78
    ) {
      setRostoValido(false);

      setTipoStatus("aviso");

      setStatusRosto(
        "Afaste um pouco o rosto"
      );

      return;
    }

    /* ===============================================
       CENTRALIZAÇÃO HORIZONTAL
    =============================================== */

    if (deslocamentoX < -0.10) {
      setRostoValido(false);

      setTipoStatus("aviso");

      setStatusRosto(
        "Mova o rosto um pouco para a direita"
      );

      return;
    }

    if (deslocamentoX > 0.10) {
      setRostoValido(false);

      setTipoStatus("aviso");

      setStatusRosto(
        "Mova o rosto um pouco para a esquerda"
      );

      return;
    }

    /* ===============================================
       CENTRALIZAÇÃO VERTICAL
    =============================================== */

    if (deslocamentoY < -0.12) {
      setRostoValido(false);

      setTipoStatus("aviso");

      setStatusRosto(
        "Abaixe um pouco o rosto"
      );

      return;
    }

    if (deslocamentoY > 0.14) {
      setRostoValido(false);

      setTipoStatus("aviso");

      setStatusRosto(
        "Levante um pouco o rosto"
      );

      return;
    }

    /* ===============================================
       TUDO CERTO
    =============================================== */

    setRostoValido(true);

    setTipoStatus("sucesso");

    setStatusRosto(
      "Rosto posicionado corretamente"
    );
  }

  /* =====================================================
     CAPTURA
  ===================================================== */

  function capturarFoto() {
    if (!rostoValido) {
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas) return;

    if (
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      return;
    }

    canvas.width =
      video.videoWidth;

    canvas.height =
      video.videoHeight;

    const contexto =
      canvas.getContext("2d");

    if (!contexto) return;

    /*
      Espelha a captura para ficar igual
      ao que a pessoa viu na câmera.
    */

    contexto.save();

    contexto.translate(
      canvas.width,
      0
    );

    contexto.scale(-1, 1);

    contexto.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height
    );

    contexto.restore();

    const imagem =
      canvas.toDataURL(
        "image/jpeg",
        0.9
      );

    setFoto(imagem);

    pararCamera();
  }

  /* =====================================================
     PARA A CÂMERA
  ===================================================== */

  function pararCamera() {
    if (animationRef.current) {
      cancelAnimationFrame(
        animationRef.current
      );

      animationRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current
        .getTracks()
        .forEach((track) =>
          track.stop()
        );

      streamRef.current = null;
    }
  }

  /* =====================================================
     REFazer FOTO
  ===================================================== */

  async function tentarNovamente() {
    setFoto(null);

    setErro("");

    setRostoValido(false);

    setTipoStatus("analisando");

    setStatusRosto(
      "Procurando seu rosto..."
    );

    setQuantidadeRostos(0);

    setCarregandoCamera(true);

    try {
      const stream =
        await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",

            width: {
              ideal: 1280,
            },

            height: {
              ideal: 720,
            },
          },

          audio: false,
        });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject =
          stream;

        await videoRef.current.play();

        setCarregandoCamera(false);

        ultimoTempoVideoRef.current = -1;

        iniciarDeteccao();
      }
    } catch (error) {
      console.error(
        "Erro ao reabrir câmera:",
        error
      );

      setCarregandoCamera(false);

      setErro(
        "Não foi possível reabrir a câmera."
      );
    }
  }

  /* =====================================================
     CONFIRMA CADASTRO
  ===================================================== */

  function confirmarCadastro() {
    if (!foto) return;

    /*
      IMPORTANTE:
      Neste momento enviamos a captura para o componente
      pai. O armazenamento biométrico seguro será feito
      posteriormente no backend.
    */

    onConfirmar(foto);

    pararCamera();
  }

  /* =====================================================
     FECHAR
  ===================================================== */

  function fecharModal() {
    pararCamera();

    onFechar();
  }

  /* =====================================================
     INICIAIS
  ===================================================== */

  function obterIniciais(nome = "") {
    return nome
      .trim()
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((parte) => parte[0])
      .join("")
      .toUpperCase();
  }

  /* =====================================================
     JSX
  ===================================================== */

  return (
    <div className="facial-overlay">
      <div className="facial-modal">

        {/* HEADER */}

        <div className="facial-header">
          <div className="facial-header-titulo">

            <div className="facial-header-icon">
              <ScanFace size={21} />
            </div>

            <div>
              <h2>
                Cadastro facial
              </h2>

              <p>
                Registre o rosto do funcionário
                para futuras confirmações.
              </p>
            </div>

          </div>

          <button
            type="button"
            className="facial-fechar"
            onClick={fecharModal}
            title="Fechar"
          >
            <X size={18} />
          </button>
        </div>


        {/* FUNCIONÁRIO */}

        <div className="facial-funcionario">

          <div className="facial-avatar">
            {obterIniciais(
              funcionario?.nome
            )}
          </div>

          <div>
            <span>
              Funcionário
            </span>

            <strong>
              {funcionario?.nome}
            </strong>

            <small>
              Matrícula{" "}
              {funcionario?.matricula}
            </small>
          </div>

        </div>


        {/* CÂMERA */}

        <div className="facial-camera-area">

          {!foto ? (

            <div
              className={`facial-video-container ${
                rostoValido
                  ? "rosto-valido"
                  : ""
              }`}
            >

              <video
                ref={videoRef}
                className="facial-video"
                autoPlay
                muted
                playsInline
              />


              {/* GUIA */}

              {!erro &&
                !carregandoCamera &&
                !carregandoDetector && (

                <div
                  className={`facial-guia-rosto ${
                    rostoValido
                      ? "valido"
                      : tipoStatus
                  }`}
                />

              )}


              {/* CARREGANDO */}

              {(carregandoCamera ||
                carregandoDetector) &&
                !erro && (

                <div className="facial-carregando">

                  <LoaderCircle
                    size={28}
                    className="facial-spinner"
                  />

                  <strong>
                    Preparando reconhecimento...
                  </strong>

                  <span>
                    Aguarde um momento
                  </span>

                </div>

              )}


              {/* ERRO */}

              {erro && (

                <div className="facial-erro-camera">

                  <VideoOff size={32} />

                  <strong>
                    Não foi possível iniciar
                    a câmera
                  </strong>

                  <p>
                    {erro}
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      window.location.reload()
                    }
                  >
                    <RefreshCw size={14} />

                    Tentar novamente
                  </button>

                </div>

              )}


              {/* STATUS */}

              {!erro &&
                !carregandoCamera &&
                !carregandoDetector && (

                <div
                  className={`facial-status-deteccao ${tipoStatus}`}
                >

                  {rostoValido ? (
                    <Check size={15} />
                  ) : (
                    <ScanFace size={15} />
                  )}

                  <span>
                    {statusRosto}
                  </span>

                </div>

              )}

            </div>

          ) : (

            /* FOTO CAPTURADA */

            <div className="facial-foto-container">

              <img
                src={foto}
                alt="Captura facial do funcionário"
              />

              <div className="facial-foto-sucesso">
                <Check size={15} />

                Captura realizada
              </div>

            </div>

          )}


          <canvas
            ref={canvasRef}
            className="facial-canvas"
          />

        </div>


        {/* INFORMAÇÕES */}

        {!foto && !erro && (

          <div className="facial-validacoes">

            <div
              className={
                quantidadeRostos === 1
                  ? "validacao-item ok"
                  : "validacao-item"
              }
            >
              <Check size={13} />

              Apenas uma pessoa
            </div>

            <div
              className={
                rostoValido
                  ? "validacao-item ok"
                  : "validacao-item"
              }
            >
              <Check size={13} />

              Rosto centralizado
            </div>

            <div
              className={
                rostoValido
                  ? "validacao-item ok"
                  : "validacao-item"
              }
            >
              <Check size={13} />

              Distância adequada
            </div>

          </div>

        )}


        {/* ORIENTAÇÃO */}

        <div className="facial-orientacoes">

          <ShieldCheck size={17} />

          <div>
            <strong>
              Para uma boa captura
            </strong>

            <p>
              Olhe diretamente para a câmera,
              mantenha o rosto visível e evite
              que outras pessoas apareçam na imagem.
            </p>
          </div>

        </div>


        {/* BOTÕES */}

        <div className="facial-acoes">

          {!foto ? (
            <>
              <button
                type="button"
                className="facial-cancelar"
                onClick={fecharModal}
              >
                Cancelar
              </button>

              <button
                type="button"
                className={`facial-capturar ${
                  rostoValido
                    ? "liberado"
                    : ""
                }`}
                onClick={capturarFoto}
                disabled={
                  !rostoValido ||
                  carregandoCamera ||
                  carregandoDetector ||
                  !!erro
                }
              >
                <Camera size={15} />

                {rostoValido
                  ? "Capturar rosto"
                  : "Posicione seu rosto"}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="facial-refazer"
                onClick={tentarNovamente}
              >
                <RefreshCw size={15} />

                Refazer captura
              </button>

              <button
                type="button"
                className="facial-confirmar"
                onClick={confirmarCadastro}
              >
                <Check size={15} />

                Confirmar cadastro
              </button>
            </>
          )}

        </div>

      </div>
    </div>
  );
}

export default CadastroFacial;