# Radiocarbon dates with their stratigraphic order: a first analysis.
#
# Reads fechas.csv (dates) and orden.csv (order), which must be in the same folder as
# this file. Calibrates with rcarbon, draws the dates and the SPD of each section, and
# prepares the data for nimbleCarbon. The nimbleCarbon model is for you to choose.
# The names of files, columns and variables are in Spanish in every language.
#
# In RStudio: open this file and press "Source".
# If rcarbon is missing, install it once with: install.packages("rcarbon")
# If on Windows or Mac that fails at "spatstat", your R is not the latest version.
# Try: install.packages(c("spatstat", "rcarbon"), type = "binary")

# ── What you can change ─────────────────────────────────────────────────────────
calendario   <- "BCAD"  # Calendar. "BCAD": years BC and AD. "BP": years before 1950
agrupar      <- 50      # Grouping: dates of the same unit less than these years apart count
                        # as one in the SPD. 0: each date counts separately
normalizadas <- TRUE    # Normalised. FALSE avoids false peaks in the SPD where the curve is steep
delta_r      <- 0       # only for Marine20: local correction (ΔR) and its error
delta_r_err  <- 0

# ── Read the files ──────────────────────────────────────────────────────────────
if (!requireNamespace("rcarbon", quietly = TRUE))
  stop("rcarbon is missing. Install it with: install.packages(\"rcarbon\")\nIf it fails, see the top of this file.")
suppressPackageStartupMessages(library(rcarbon))

# The folder of this file, depending on how it is run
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
    stop("fechas.csv was not found. Put it in the same folder as this file and use \"Source\".")
  normalizePath(posibles[1])
}
carpeta <- buscar_carpeta()
# Everything is read as text, so that a unit called "007" or "NA" keeps its name
leer <- function(archivo) read.csv(file.path(carpeta, archivo), colClasses = "character",
                                   na.strings = character(0), fileEncoding = "UTF-8-BOM")

fechas <- leer("fechas.csv")
fechas$edad  <- as.numeric(fechas$edad)
fechas$error <- as.numeric(fechas$error)
fechas$curva <- tolower(fechas$curva)
if (anyDuplicated(fechas$id)) stop("fechas.csv has repeated values of id.")

hay_orden <- file.exists(file.path(carpeta, "orden.csv"))
orden <- if (hay_orden) leer("orden.csv") else
  data.frame(mas_reciente = character(0), mas_antigua = character(0))
if (!hay_orden) message("There is no orden.csv: going on without the stratigraphic order.")

marina <- fechas$curva == "marine20"
if (any(marina) && delta_r == 0 && delta_r_err == 0)
  warning("Marine20 is used without a local correction. Set delta_r and delta_r_err at the top.")
fechas$delta_r     <- ifelse(marina, delta_r, 0)
fechas$delta_r_err <- ifelse(marina, delta_r_err, 0)

# ── Calibrate ───────────────────────────────────────────────────────────────────
calibrar <- function(f) calibrate(f$edad, f$error, ids = f$id, calCurves = f$curva,
                                  resOffsets = f$delta_r, resErrors = f$delta_r_err,
                                  normalised = normalizadas, verbose = FALSE)
# A date outside the curve would stop all the others: it is set aside, with a message
sirve <- vapply(seq_len(nrow(fechas)), function(i)
  tryCatch({ calibrar(fechas[i, ]); TRUE }, error = function(e) {
    message("Could not be calibrated, it is outside the curve: ", fechas$id[i]); FALSE }), logical(1))
# What was above and below a date set aside keeps its order
for (x in fechas$id[!sirve]) {
  orden <- rbind(orden, expand.grid(mas_reciente = orden$mas_reciente[orden$mas_antigua == x],
                                    mas_antigua = orden$mas_antigua[orden$mas_reciente == x],
                                    stringsAsFactors = FALSE))
}
fechas <- fechas[sirve, ]
if (!nrow(fechas)) stop("There are no dates left that can be calibrated.")
orden <- unique(orden[orden$mas_reciente %in% fechas$id & orden$mas_antigua %in% fechas$id, ])

calibradas <- calibrar(fechas)
fechas$mediana_bp <- medCal(calibradas)
resumen <- summary(calibradas, prob = 0.95, calendar = calendario)
resumen[resumen == "NA to NA"] <- ""
write.csv(cbind(fechas, resumen[, -1, drop = FALSE]),
          file.path(carpeta, "fechas_calibradas.csv"), row.names = FALSE, fileEncoding = "UTF-8")

# ── Draw each section: its dates and its SPD ────────────────────────────────────
secciones <- unique(fechas$seccion)
unidad <- match(paste(fechas$seccion, fechas$ue, sep = "\r"),
                unique(paste(fechas$seccion, fechas$ue, sep = "\r")))
grupos <- if (agrupar > 0) binPrep(unidad, fechas$edad, h = agrupar) else as.character(seq_len(nrow(fechas)))

# From the latest, at the top, to the earliest. Dark: the most probable 95%; the line is
# the median. All have the same height
dibujar_fechas <- function(k, limites) {
  par(mar = c(4, 11, 3, 1))
  plot(NULL, xlim = -limites, ylim = c(length(k) + 0.1, 0), axes = FALSE, ylab = "",
       xlab = if (calendario == "BP") "Years cal BP" else "Years BC (with a minus sign) and AD")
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
      title(paste0(s, ": calibrated dates (", length(i), ")",
                   if (length(paginas) > 1) paste0(", page ", p, " of ", length(paginas))))
    }
    par(mar = c(4, 4, 4, 1))
    par(ann = FALSE)
    plot(spd(calibradas[i], timeRange = limites, bins = grupos[i], verbose = FALSE), calendar = calendario)
    par(ann = TRUE)
    title(ylab = "Summed probability",
          xlab = if (calendario == "BP") "Years cal BP" else "Years BC and AD")
    title(paste0(s, ": SPD"), line = 2)
    mtext(paste0("Dates: ", length(i), ". Groups: ", length(unique(grupos[i])),
                 ". With few dates, the shape of the curve is not reliable."), line = 0.5, cex = 0.8)
  }
}
# With cairo, the letters of any language come out, such as those in "Teōtīhuacān"
if (capabilities("cairo")) {
  cairo_pdf(file.path(carpeta, "graficas.pdf"), width = 9, height = 7, onefile = TRUE)
} else pdf(file.path(carpeta, "graficas.pdf"), width = 9, height = 7)
dibujar()
invisible(dev.off())
if (interactive()) dibujar()

# ── Data for nimbleCarbon ───────────────────────────────────────────────────────
# theta[i] is the calibrated date of sample i, in years cal BP: a larger number is
# earlier. In the code of the model, the order of the matrix is written like this:
#   for (k in 1:K) { orden[k] ~ dconstraint(theta[antigua[k]] > theta[reciente[k]]) }
# The order is that of the deposits. A residual or intrusive sample may contradict it:
# decide first whether it should be in the model.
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
} else message("There is more than one curve: add to the constants the one each date uses.")
datos <- list(X = fechas$edad - fechas$delta_r,
              sigma = sqrt(fechas$error^2 + fechas$delta_r_err^2),
              orden = rep(1, nrow(orden)))

# Initial values: the medians, moved just enough to follow the order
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

# ── Summary ─────────────────────────────────────────────────────────────────────
for (s in secciones) {
  ids <- fechas$id[fechas$seccion == s]
  message(s, ". Dates: ", length(ids), ". Order pairs: ", sum(orden$mas_reciente %in% ids))
}
message("Done. Results in ", carpeta, ": fechas_calibradas.csv, graficas.pdf and nimbleCarbon.rds")
