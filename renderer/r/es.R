# Fechas de carbono 14 con su orden estratigráfico: primer análisis.
#
# Lee fechas.csv y orden.csv, que deben estar en la misma carpeta que este archivo.
# Calibra con rcarbon, dibuja las fechas y la SPD de cada sección, y deja los datos
# listos para nimbleCarbon. El modelo de nimbleCarbon lo eliges tú.
#
# En RStudio: abre este archivo y pulsa "Source".
# Si falta rcarbon, instálalo una vez con: install.packages("rcarbon")
# Si en Windows o Mac esa instalación falla en "spatstat", tu R no es la última versión.
# Prueba con: install.packages(c("spatstat", "rcarbon"), type = "binary")

# ── Lo que puedes cambiar ──────────────────────────────────────────────────────
calendario   <- "BCAD"  # "BCAD": años a. C. y d. C. "BP": años antes de 1950
agrupar      <- 50      # las fechas de una misma unidad separadas por menos de estos años
                        # cuentan como una sola en la SPD. 0: cada fecha cuenta aparte
normalizadas <- TRUE    # FALSE evita picos falsos en la SPD donde la curva es muy inclinada
delta_r      <- 0       # solo para Marine20: corrección local (ΔR) y su error
delta_r_err  <- 0

# ── Leer los archivos ──────────────────────────────────────────────────────────
if (!requireNamespace("rcarbon", quietly = TRUE))
  stop("Falta rcarbon. Instálalo con: install.packages(\"rcarbon\")\nSi falla, mira el principio de este archivo.")
suppressPackageStartupMessages(library(rcarbon))

# La carpeta de este archivo, según cómo se ejecute
buscar_carpeta <- function() {
  arg <- grep("^--file=", commandArgs(FALSE), value = TRUE)
  fuentes <- unlist(lapply(sys.frames(), function(f) f$ofile))
  posibles <- c(if (length(fuentes)) dirname(tail(fuentes, 1)),
                if (length(arg)) dirname(gsub("~+~", " ", sub("^--file=", "", arg[1]), fixed = TRUE)),
                if (Sys.getenv("RSTUDIO") == "1" && requireNamespace("rstudioapi", quietly = TRUE))
                  tryCatch(dirname(rstudioapi::getSourceEditorContext()$path), error = function(e) NULL),
                getwd())
  posibles <- posibles[file.exists(file.path(posibles, "fechas.csv"))]
  if (!length(posibles))
    stop("No se encuentra fechas.csv. Ponlo en la misma carpeta que este archivo y usa \"Source\".")
  normalizePath(posibles[1])
}
carpeta <- buscar_carpeta()
# Todo se lee como texto, para que una unidad "007" o "NA" conserve su nombre
leer <- function(archivo) read.csv(file.path(carpeta, archivo), colClasses = "character",
                                   na.strings = character(0), fileEncoding = "UTF-8-BOM")

fechas <- leer("fechas.csv")
fechas$edad  <- as.numeric(fechas$edad)
fechas$error <- as.numeric(fechas$error)
fechas$curva <- tolower(fechas$curva)
if (anyDuplicated(fechas$id)) stop("En fechas.csv hay valores de id repetidos.")

hay_orden <- file.exists(file.path(carpeta, "orden.csv"))
orden <- if (hay_orden) leer("orden.csv") else
  data.frame(mas_reciente = character(0), mas_antigua = character(0))
if (!hay_orden) message("No hay orden.csv: se sigue sin el orden estratigráfico.")

marina <- fechas$curva == "marine20"
if (any(marina) && delta_r == 0 && delta_r_err == 0)
  warning("Se usa Marine20 sin corrección local. Escribe delta_r y delta_r_err al principio.")
fechas$delta_r     <- ifelse(marina, delta_r, 0)
fechas$delta_r_err <- ifelse(marina, delta_r_err, 0)

# ── Calibrar ───────────────────────────────────────────────────────────────────
calibrar <- function(f) calibrate(f$edad, f$error, ids = f$id, calCurves = f$curva,
                                  resOffsets = f$delta_r, resErrors = f$delta_r_err,
                                  normalised = normalizadas, verbose = FALSE)
# Una fecha fuera de la curva detendría a todas las demás: se aparta y se avisa
sirve <- vapply(seq_len(nrow(fechas)), function(i)
  tryCatch({ calibrar(fechas[i, ]); TRUE }, error = function(e) {
    message("No se pudo calibrar, está fuera de la curva: ", fechas$id[i]); FALSE }), logical(1))
# Lo que estaba encima y debajo de una fecha apartada conserva su orden
for (x in fechas$id[!sirve]) {
  orden <- rbind(orden, expand.grid(mas_reciente = orden$mas_reciente[orden$mas_antigua == x],
                                    mas_antigua = orden$mas_antigua[orden$mas_reciente == x],
                                    stringsAsFactors = FALSE))
}
fechas <- fechas[sirve, ]
if (!nrow(fechas)) stop("No queda ninguna fecha que se pueda calibrar.")
orden <- unique(orden[orden$mas_reciente %in% fechas$id & orden$mas_antigua %in% fechas$id, ])

calibradas <- calibrar(fechas)
fechas$mediana_bp <- medCal(calibradas)
resumen <- summary(calibradas, prob = 0.95, calendar = calendario)
resumen[resumen == "NA to NA"] <- ""
write.csv(cbind(fechas, resumen[, -1, drop = FALSE]),
          file.path(carpeta, "fechas_calibradas.csv"), row.names = FALSE, fileEncoding = "UTF-8")

# ── Dibujar cada sección: sus fechas y su SPD ──────────────────────────────────
secciones <- unique(fechas$seccion)
unidad <- match(paste(fechas$seccion, fechas$ue, sep = "\r"),
                unique(paste(fechas$seccion, fechas$ue, sep = "\r")))
grupos <- if (agrupar > 0) binPrep(unidad, fechas$edad, h = agrupar) else as.character(seq_len(nrow(fechas)))

# De la más reciente, arriba, a la más antigua. En oscuro, el 95 % más probable; la raya
# es la mediana. Todas tienen la misma altura
dibujar_fechas <- function(k, limites) {
  par(mar = c(4, 11, 3, 1))
  plot(NULL, xlim = -limites, ylim = c(length(k) + 0.1, 0), axes = FALSE, ylab = "",
       xlab = if (calendario == "BP") "Años cal BP" else "Años a. C. (con signo menos) y d. C.")
  marcas <- if (calendario == "BP") pretty(limites) else pretty(1950 - limites)
  marcas[marcas == 0 & calendario != "BP"] <- 1
  axis(1, at = if (calendario == "BP") -marcas else ifelse(marcas > 0, marcas - 1950, marcas - 1949),
       labels = marcas)
  zonas <- hpdi(calibradas[k], credMass = 0.95)
  for (n in seq_along(k)) {
    g <- calibradas$grids[[k[n]]]
    alto <- 0.85 * g$PrDens / max(g$PrDens)
    polygon(-c(g$calBP, rev(g$calBP)), n - c(alto, rep(0, nrow(g))), col = "grey85", border = NA)
    for (z in seq_len(nrow(zonas[[n]]))) {
      d <- g$calBP <= zonas[[n]][z, 1] & g$calBP >= zonas[[n]][z, 2]
      polygon(-c(g$calBP[d], rev(g$calBP[d])), n - c(alto[d], rep(0, sum(d))), col = "grey45", border = NA)
    }
    segments(-fechas$mediana_bp[k[n]], n, -fechas$mediana_bp[k[n]], n - 0.85)
    mtext(paste(fechas$ue[k[n]], fechas$muestra[k[n]], sep = ":"), side = 2, at = n - 0.3, las = 1, cex = 0.7)
  }
}
dibujar <- function() {
  antes <- par(no.readonly = TRUE); on.exit(par(antes))
  for (s in secciones) {
    i <- which(fechas$seccion == s)
    limites <- range(unlist(lapply(calibradas$grids[i], function(g) g$calBP)))
    limites <- c(min(55000, limites[2] + 100), max(0, limites[1] - 100))
    i <- i[order(fechas$mediana_bp[i])]
    paginas <- split(i, (seq_along(i) - 1) %/% 25)
    for (p in seq_along(paginas)) {
      dibujar_fechas(paginas[[p]], limites)
      title(paste0(s, ": fechas calibradas (", length(i), ")",
                   if (length(paginas) > 1) paste0(", página ", p, " de ", length(paginas))))
    }
    par(mar = c(4, 4, 4, 1))
    par(ann = FALSE)
    plot(spd(calibradas[i], timeRange = limites, bins = grupos[i], verbose = FALSE), calendar = calendario)
    par(ann = TRUE)
    title(ylab = "Probabilidad sumada",
          xlab = if (calendario == "BP") "Años cal BP" else "Años a. C. y d. C.")
    title(paste0(s, ": SPD"), line = 2)
    mtext(paste0("Fechas: ", length(i), ". Grupos: ", length(unique(grupos[i])),
                 ". Con pocas fechas, la forma de la curva no es fiable."), line = 0.5, cex = 0.8)
  }
}
# Con cairo salen las letras de cualquier idioma, como las de "Teōtīhuacān"
if (capabilities("cairo")) {
  cairo_pdf(file.path(carpeta, "graficas.pdf"), width = 9, height = 7, onefile = TRUE)
} else pdf(file.path(carpeta, "graficas.pdf"), width = 9, height = 7)
dibujar()
invisible(dev.off())
if (interactive()) dibujar()

# ── Datos para nimbleCarbon ────────────────────────────────────────────────────
# theta[i] es la fecha calibrada de la muestra i, en años cal BP: un número mayor es más
# antiguo. En el código del modelo, el orden de la matriz se escribe así:
#   for (k in 1:K) { orden[k] ~ dconstraint(theta[antigua[k]] > theta[reciente[k]]) }
# El orden es el de los depósitos. Una muestra residual o intrusiva puede contradecirlo:
# decide antes si debe entrar en el modelo.
curva_nimble <- function(nombre) {
  x <- read.csv(system.file("extdata", paste0(nombre, ".14c"), package = "rcarbon"),
                comment.char = "#", header = FALSE)
  x <- x[order(-x[[1]]), ]
  list(calBP = x[[1]], C14BP = x[[2]], C14err = x[[3]])
}
constantes <- list(N = nrow(fechas), K = nrow(orden),
                   reciente = match(orden$mas_reciente, fechas$id),
                   antigua  = match(orden$mas_antigua, fechas$id),
                   seccion  = match(fechas$seccion, secciones))
if (length(unique(fechas$curva)) == 1) {
  constantes <- c(constantes, curva_nimble(fechas$curva[1]))
} else message("Hay más de una curva: añade tú a las constantes la que use cada fecha.")
datos <- list(X = fechas$edad - fechas$delta_r,
              sigma = sqrt(fechas$error^2 + fechas$delta_r_err^2),
              orden = rep(1, nrow(orden)))

# Valores iniciales: las medianas, movidas lo justo para que cumplan el orden
inicio <- fechas$mediana_bp
for (vuelta in seq_len(nrow(fechas))) {
  mal <- which(inicio[constantes$antigua] <= inicio[constantes$reciente])
  if (!length(mal)) break
  for (k in mal) inicio[constantes$antigua[k]] <-
    max(inicio[constantes$antigua[k]], inicio[constantes$reciente[k]] + 1)
}
iniciales <- list(theta = inicio)
saveRDS(list(constantes = constantes, datos = datos, iniciales = iniciales, fechas = fechas, orden = orden),
        file.path(carpeta, "nimbleCarbon.rds"))

# ── Resumen ────────────────────────────────────────────────────────────────────
for (s in secciones) {
  ids <- fechas$id[fechas$seccion == s]
  message(s, ". Fechas: ", length(ids), ". Pares de orden: ", sum(orden$mas_reciente %in% ids))
}
message("Listo. Resultados en ", carpeta, ": fechas_calibradas.csv, graficas.pdf y nimbleCarbon.rds")
