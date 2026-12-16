'use client'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import apiClient from "@/config/apiClient";
import { ReportLoadingRows } from "@/components/reports/ReportTableState";
import { AppContext } from "@/context/AppContext";
import { Fragment, useContext, useEffect, useRef, useState } from "react";
import { ExpandButton, LoansGranted, useLoanIndex } from "./LoanBreakdown";
import { FileText, FileSpreadsheet } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { IDataStateExpenses } from "@/app/(app)/reports/expenses/types";
// import { getExpensesSum } from "./utils";


const months = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const generateMonthOptions = () => {
  const options = [];
  const startYear = 2024;
  const startMonth = 0; // January
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();

  for (let year = startYear; year <= currentYear; year++) {
    const startM = year === startYear ? startMonth : 0;
    const endM = year === currentYear ? currentMonth : 11;
    for (let month = startM; month <= endM; month++) {
      options.push({ value: `${year}-${month}`, label: `${months[month]} ${year}` });
    }
  }
  return options;
};

const getBankExpenses = (data: IDataStateExpenses) => {
  const bankExpenses = {
    withdrawals: data.withdrawals.filter(item => !item.userId).reduce((acc, i) => acc + i.amount, 0),
    loans: data.loans.filter(item => !item.userId).reduce((acc, i) => acc + i.amount, 0),
    payouts: data.payouts.filter(item => !item.userId).reduce((acc, i) => acc + i.amount, 0),
    administrative: data.administrative.filter(item => !item.userId).reduce((acc, i) => acc + i.amount, 0),
    dividends: data.dividends.filter(item => !item.userId).reduce((acc, i) => acc + i.amount, 0),
    socialFundsLegal: data.socialFunds.filter(item => !item.userId && item.socialFunds.name === 'LEGAL').reduce((acc, i) => acc + i.amount, 0),
    socialFundsSocial: data.socialFunds.filter(item => !item.userId && item.socialFunds.name === 'SOCIAL').reduce((acc, i) => acc + i.amount, 0),
    others: data.others.filter(item => !item.userId).reduce((acc, i) => acc + i.amount, 0),
  };
  return bankExpenses;
}



const getTotalSum = (data: IDataStateExpenses) => {
  const sum = {
    withdrawals: data.withdrawals.reduce((acc, i) => acc + i.amount, 0) + data.accumulated.withdrawals,
    loans: data.loans.reduce((acc, i) => acc + i.amount, 0) + data.accumulated.loans,
    payouts: data.payouts.reduce((acc, i) => acc + i.amount, 0) + data.accumulated.payouts,
    administrative: data.administrative.reduce((acc, i) => acc + i.amount, 0) + data.accumulated.administrative,
    dividends: data.dividends.reduce((acc, i) => acc + i.amount, 0) + data.accumulated.dividends,
    socialFundsLegal: data.socialFunds.filter(item => item.socialFunds.name === 'LEGAL').reduce((acc, i) => acc + i.amount, 0) + data.accumulated.socialFundsLegal,
    socialFundsSocial: data.socialFunds.filter(item => item.socialFunds.name === 'SOCIAL').reduce((acc, i) => acc + i.amount, 0) + data.accumulated.socialFundsSocial,
    others: data.others.reduce((acc, i) => acc + i.amount, 0) + data.accumulated.others,
  };
  return sum;
}

function ExpensesReportTable({ month }: { month?: string } = {}) {
  const [data, setData] = useState<IDataStateExpenses>({
    withdrawals: [],
    users: [],
    loans: [],
    payouts: [],
    socialFunds: [],
    others: [],
    dividends: [],
    administrative: [],
    accumulated: {
      withdrawals: 0,
      loans: 0,
      administrative: 0,
      dividends: 0,
      payouts: 0,
      socialFundsSocial: 0,
      socialFundsLegal: 0,
      others: 0,
    }
  })
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();
  const defaultMonthValue = `${currentYear}-${currentMonth}`;
  const defaultMonthLabel = `${months[currentMonth]} ${currentYear}`;

  const [internalMonth, setSelectedMonth] = useState(defaultMonthValue);
  const selectedMonth = month ?? internalMonth;
  const monthLabel = (() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    return `${months[m]} ${y}`;
  })();
  const requestId = useRef(0);
  const loanIndex = useLoanIndex();
  const monthEnd = (() => {
    const [y, mo] = selectedMonth.split('-').map(Number);
    return new Date(y, mo + 1, 0, 23, 59, 59, 999);
  })();
  const [openRows, setOpenRows] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const toggleRow = (id: string) => setOpenRows((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const [, setSelectedMonthLabel] = useState(defaultMonthLabel);
  const [searchTerm, setSearchTerm] = useState('');
  const { bank } = useContext(AppContext)

  const fetchExpenses = async (monthValue: string) => {
    const id = ++requestId.current;
    const [year, month] = monthValue.split('-').map(Number);
    const startOfMonth = new Date(year, month, 1, 0, 0, 0, 0);
    const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59, 999);
    const startOfDate = startOfMonth.toISOString();
    const endOfDate = endOfMonth.toISOString();
    setLoading(true);
    let res;
    try {
      res = await apiClient.get(`/reports/expenses?startOfDate=${startOfDate}&endOfDate=${endOfDate}`)
    } finally {
      if (id === requestId.current) setLoading(false);
    }
    if (id !== requestId.current) return;
    if (res.data) {
      console.log(res.data)
      setData(res.data);
    }
  };

  useEffect(() => {
    fetchExpenses(selectedMonth);
  }, [selectedMonth])

  const bankExpenses = getBankExpenses(data);
  const totalSum = getTotalSum(data);
  const monthOptions = generateMonthOptions();

  const filteredUsers = data.users.filter(user => `${user.name} ${user.lastname}`.toLowerCase().includes(searchTerm.toLowerCase()));

  const filteredWithdrawals = data.withdrawals.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId)).reduce((acc, i) => acc + i.amount, 0);
  const filteredLoans = data.loans.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId)).reduce((acc, i) => acc + i.amount, 0);
  const filteredPayouts = data.payouts.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId)).reduce((acc, i) => acc + i.amount, 0);
  const filteredAdministrative = data.administrative.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId)).reduce((acc, i) => acc + i.amount, 0);
  const filteredDividends = data.dividends.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId)).reduce((acc, i) => acc + i.amount, 0);
  const filteredSocialFundsLegal = data.socialFunds.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId) && item.socialFunds.name === 'LEGAL').reduce((acc, i) => acc + i.amount, 0);
  const filteredSocialFundsSocial = data.socialFunds.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId) && item.socialFunds.name === 'SOCIAL').reduce((acc, i) => acc + i.amount, 0);
  const filteredOthers = data.others.filter(item => item.userId && filteredUsers.some(u => u.id === item.userId)).reduce((acc, i) => acc + i.amount, 0);

  const handleMonthChange = (value: string) => {
    setSelectedMonth(value);
    const option = monthOptions.find(opt => opt.value === value);
    if (option) setSelectedMonthLabel(option.label);
  };

  const handleExportPDF = () => {
    // Placeholder for PDF export
    alert('Exportar a PDF');
  };

  const handleExportExcel = () => {
    // Placeholder for Excel export
    alert('Exportar a Excel');
  };

  return (
    <div className="space-y-6 py-5">
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Reporte de Egresos</CardTitle>
              {!month && <p className="text-muted-foreground">Selecciona un mes para ver los egresos</p>}
            </div>
            <div className="flex items-center gap-4">
              {!month && (<Select value={selectedMonth} onValueChange={handleMonthChange}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Selecciona un mes" />
                </SelectTrigger>
                <SelectContent>
                  {monthOptions.map(option => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}
              <Input
                placeholder="Buscar por nombre..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-[200px]"
              />
              <Button onClick={handleExportPDF} variant="outline" className="[&_svg]:text-rose-600 dark:[&_svg]:text-rose-400">
                <FileText className="w-4 h-4 mr-2" />
                PDF
              </Button>
              <Button onClick={handleExportExcel} variant="outline" className="[&_svg]:text-emerald-600 dark:[&_svg]:text-emerald-400">
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                Excel
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>
      <Card>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Fecha</TableHead>
          <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Nombres y Appellidos</TableHead>
          <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Retiro Ahorros</TableHead>
          <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Prestamos</TableHead>
          <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Intereses Pagados </TableHead>
          <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Gastos Administrativos </TableHead>
          <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Utilidad Distribuida</TableHead>
          <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Reserva Legal</TableHead>
          <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Fondo Social</TableHead>
          <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Otros</TableHead>
          <TableHead className="min-w-[100px] w-fit whitespace-nowrap">Totales</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {loading ? <ReportLoadingRows cols={11} /> : <>
        <TableRow>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{monthLabel}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{bank.bank.name}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankExpenses.withdrawals)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankExpenses.loans)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankExpenses.payouts)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankExpenses.administrative)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankExpenses.dividends)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankExpenses.socialFundsLegal)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankExpenses.socialFundsSocial)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankExpenses.others)}</TableCell>
          {/* <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(bankExpenses.withdrawals + bankExpenses.loans + bankExpenses.payouts + bankExpenses.administrative + bankExpenses.dividends + bankExpenses.socialFundsLegal + bankExpenses.socialFundsSocial + bankExpenses.others)}</TableCell> */}
        </TableRow>
        {filteredUsers.map((user) => {
          const userWithdrawals = data.withdrawals.filter(item => item.userId === user.id).reduce((acum, item) => acum + item.amount, 0);
          const userLoans = data.loans.filter(item => item.userId === user.id).reduce((acum, item) => acum + item.amount, 0);
          const userPayouts = data.payouts.filter(item => item.userId === user.id).reduce((acum, item) => acum + item.amount, 0);
          const userAdministrative = data.administrative.filter(item => item.userId === user.id).reduce((acum, item) => acum + item.amount, 0);
          const userDividends = data.dividends.filter(item => item.userId === user.id).reduce((acum, item) => acum + item.amount, 0);
          const userSocialFundsLegal = data.socialFunds.filter(item => item.userId === user.id && item.socialFunds.name === 'LEGAL').reduce((acum, item) => acum + item.amount, 0);
          const userSocialFundsSocial = data.socialFunds.filter(item => item.userId === user.id && item.socialFunds.name === 'SOCIAL').reduce((acum, item) => acum + item.amount, 0);
          const userOthers = data.others.filter(item => item.userId === user.id).reduce((acum, item) => acum + item.amount, 0);
          // const userTotal = userWithdrawals + userLoans + userPayouts + userAdministrative + userDividends + userSocialFundsLegal + userSocialFundsSocial + userOthers;
          const userLoanList = data.loans.filter(item => item.userId === user.id);
          const isOpen = openRows.has(user.id);
          return (
            <Fragment key={user.id}>
            <TableRow>
              <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{monthLabel}</TableCell>
              <TableCell className="min-w-[100px] w-fit whitespace-nowrap">
                <div className="flex items-start">
                  <ExpandButton open={isOpen} onClick={() => toggleRow(user.id)} disabled={userLoanList.length === 0} />
                  <div>
                    <div>{user.lastname},</div>
                    <div>{user.name}</div>
                  </div>
                </div>
              </TableCell>
              <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(userWithdrawals)}</TableCell>
              <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(userLoans)}</TableCell>
              <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(userPayouts)}</TableCell>
              <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(userAdministrative)}</TableCell>
              <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(userDividends)}</TableCell>
              <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(userSocialFundsLegal)}</TableCell>
              <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(userSocialFundsSocial)}</TableCell>
              <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(userOthers)}</TableCell>
              {/* <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(userTotal)}</TableCell> */}
            </TableRow>
            {isOpen && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={10} className="pt-0 pb-3 pl-12">
                  <LoansGranted
                    loans={userLoanList.map((l) => ({ id: l.id ?? "", amount: Number(l.amount), date: l.date as unknown as string }))}
                    index={loanIndex}
                    asOf={monthEnd}
                  />
                </TableCell>
              </TableRow>
            )}
            </Fragment>
          )
        })}
      </>}
      </TableBody>
      <TableFooter>
        <TableRow className="bg-gray-100 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
          <TableCell className="font-medium text-right min-w-[100px] w-fit whitespace-nowrap" colSpan={2}>
            Total de Egresos del Mes
          </TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredWithdrawals + bankExpenses.withdrawals)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredLoans + bankExpenses.loans)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredPayouts + bankExpenses.payouts)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredAdministrative + bankExpenses.administrative)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredDividends + bankExpenses.dividends)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredSocialFundsLegal + bankExpenses.socialFundsLegal)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredSocialFundsSocial + bankExpenses.socialFundsSocial)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredOthers + bankExpenses.others)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(filteredWithdrawals + bankExpenses.withdrawals + filteredLoans + bankExpenses.loans + filteredPayouts + bankExpenses.payouts + filteredAdministrative + bankExpenses.administrative + filteredDividends + bankExpenses.dividends + filteredSocialFundsLegal + bankExpenses.socialFundsLegal + filteredSocialFundsSocial + bankExpenses.socialFundsSocial + filteredOthers + bankExpenses.others)}</TableCell>
        </TableRow>
        <TableRow className="bg-gray-100 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
          <TableCell className="font-medium text-right min-w-[100px] w-fit whitespace-nowrap" colSpan={2}>
            Egresos acumulados al mes anterior
          </TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.withdrawals)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.loans)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.payouts)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.administrative)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.dividends)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.socialFundsLegal)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.socialFundsSocial)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.others)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(data.accumulated.withdrawals + data.accumulated.loans + data.accumulated.payouts + data.accumulated.administrative + data.accumulated.dividends + data.accumulated.socialFundsLegal + data.accumulated.socialFundsSocial + data.accumulated.others)}</TableCell>
        </TableRow>
        <TableRow className="bg-gray-100 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
          <TableCell className="font-medium text-right min-w-[100px] w-fit whitespace-nowrap" colSpan={2}>
            Total de egresos Acumulados a la Fecha
          </TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.withdrawals)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.loans)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.payouts)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.administrative)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.dividends)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.socialFundsLegal)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.socialFundsSocial)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.others)}</TableCell>
          <TableCell className="min-w-[100px] w-fit whitespace-nowrap">{formatCurrency(totalSum.withdrawals + totalSum.loans + totalSum.payouts + totalSum.administrative + totalSum.dividends + totalSum.socialFundsLegal + totalSum.socialFundsSocial + totalSum.others)}</TableCell>
        </TableRow>
        <TableRow className="border-t border-gray-200 dark:border-gray-700">
          <TableCell colSpan={11} className="py-2">
            <div className="text-center text-sm text-muted-foreground">
              ******************** Fin del Reporte de Egresos ********************
            </div>
          </TableCell>
        </TableRow>
      </TableFooter>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
export default ExpensesReportTable;
