const budgetsService = require('./budgets.service');

async function listBudgets(req, res, next) {
  try {
    const data = await budgetsService.listBudgets(req.user.organizationId, req.user, {
      unitId: req.query.unitId,
      status: req.query.status,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createBudget(req, res, next) {
  try {
    const data = await budgetsService.createBudget(req.user.organizationId, req.user, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function submitBudget(req, res, next) {
  try {
    const data = await budgetsService.submitBudget(req.user.organizationId, req.user, req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function decideBudget(req, res, next) {
  try {
    const data = await budgetsService.decideBudget(req.user.organizationId, req.user, req.params.id, req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function closeBudget(req, res, next) {
  try {
    const data = await budgetsService.closeBudget(req.user.organizationId, req.user, req.params.id, req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createReservation(req, res, next) {
  try {
    const data = await budgetsService.createReservation(
      req.user.organizationId,
      req.user,
      req.params.id,
      req.body
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function decideReservation(req, res, next) {
  try {
    const data = await budgetsService.decideReservation(
      req.user.organizationId,
      req.user,
      req.params.id,
      req.params.resId,
      req.body
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function settleReservation(req, res, next) {
  try {
    const data = await budgetsService.settleReservation(
      req.user.organizationId,
      req.user,
      req.params.id,
      req.params.resId,
      req.body
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function reverseActual(req, res, next) {
  try {
    const data = await budgetsService.reverseActual(req.user.organizationId, req.user, req.params.id, req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createRevision(req, res, next) {
  try {
    const data = await budgetsService.createRevision(
      req.user.organizationId,
      req.user,
      req.params.id,
      req.body
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function decideRevision(req, res, next) {
  try {
    const data = await budgetsService.decideRevision(
      req.user.organizationId,
      req.user,
      req.params.id,
      req.params.revId,
      req.body
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createTransfer(req, res, next) {
  try {
    const data = await budgetsService.createTransfer(req.user.organizationId, req.user, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function decideTransfer(req, res, next) {
  try {
    const data = await budgetsService.decideTransfer(
      req.user.organizationId,
      req.user,
      req.params.id,
      req.params.transferId,
      req.body
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listBudgets,
  createBudget,
  submitBudget,
  decideBudget,
  closeBudget,
  createReservation,
  decideReservation,
  settleReservation,
  reverseActual,
  createRevision,
  decideRevision,
  createTransfer,
  decideTransfer,
};
